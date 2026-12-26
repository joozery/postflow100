import secrets
import time

from redis.asyncio import Redis

RELEASE = "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end return 0"


async def acquire(redis: Redis, key: str, ttl_seconds: int) -> str | None:
    token = secrets.token_hex(16)
    return token if await redis.set(key, token, nx=True, ex=ttl_seconds) else None


async def release(redis: Redis, key: str, token: str) -> None:
    await redis.eval(RELEASE, 1, key, token)  # type: ignore[misc]


async def rate_limit_wait(redis: Redis, name: str, per_minute: int) -> int:
    """0 when a slot was taken, otherwise seconds until the next window."""
    window = int(time.time() // 60)
    key = f"rate:{name}:{window}"
    count = await redis.incr(key)
    if count == 1:
        await redis.expire(key, 120)
    return 0 if count <= per_minute else int((window + 1) * 60 - time.time()) + 1
