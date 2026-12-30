from fastapi import Request

from app.errors import ApiError


async def throttle(request: Request, key: str, limit: int, window: int) -> None:
    redis = request.app.state.redis
    count = await redis.incr(f"throttle:{key}")
    if count == 1:
        await redis.expire(f"throttle:{key}", window)
    if count > limit:
        raise ApiError(429, "TOO_MANY_ATTEMPTS", "Too many attempts, try again later")
