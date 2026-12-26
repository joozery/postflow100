import asyncio
from collections.abc import Awaitable, Callable

from bson import ObjectId
from celery import Celery
from celery.signals import setup_logging as celery_logging
from redis.asyncio import Redis

from app.config import get_settings
from app.database.mongo import Database, create_client, database
from app.logs import setup_logging

settings = get_settings()
celery_app = Celery("post100", broker=settings.redis_url)
celery_app.conf.update(
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_ignore_result=True,
    worker_prefetch_multiplier=1,
    worker_concurrency=settings.worker_concurrency,
    task_soft_time_limit=settings.job_timeout_seconds + 30,
    task_time_limit=settings.job_timeout_seconds + 60,
    broker_connection_retry_on_startup=True,
    broker_transport_options={"socket_connect_timeout": 3},
    beat_schedule={"tick": {"task": "post100.tick", "schedule": 10.0, "options": {"expires": 9}}},
)


@celery_logging.connect
def _logging(**_: object) -> None:
    setup_logging()


def _with_services[T](work: Callable[[Database, Redis], Awaitable[T]]) -> T:
    async def main() -> T:
        client = create_client()
        redis = Redis.from_url(settings.redis_url)
        try:
            return await work(database(client), redis)
        finally:
            await redis.aclose()
            await client.close()

    return asyncio.run(main())


@celery_app.task(name="post100.run_job")
def run_job_task(job_id: str) -> None:
    from automation.tasks.publish import run_job

    result = _with_services(lambda db, redis: run_job(db, redis, ObjectId(job_id)))
    if result and result.retry_in is not None:
        celery_app.send_task("post100.run_job", args=[job_id], countdown=result.retry_in)


@celery_app.task(name="post100.tick")
def tick_task() -> None:
    from automation.scheduler.beat import tick

    _with_services(tick)
