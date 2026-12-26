import asyncio
import contextlib
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.config import get_settings
from app.errors import ApiError
from app.models.enums import Role
from app.security.auth import principal_from_token
from app.services.events import channel

router = APIRouter()
MAX_CONNECTION_SECONDS = 240


@router.websocket("/ws")
async def events(websocket: WebSocket):
    origin = websocket.headers.get("origin")
    if origin and origin not in get_settings().cors_list:
        await websocket.close(code=4403)
        return
    await websocket.accept()
    db, redis = websocket.app.state.db, websocket.app.state.redis
    try:
        # The token arrives as a message so it never appears in URLs or access logs.
        hello = await asyncio.wait_for(websocket.receive_json(), timeout=10)
        token = str(hello.get("token", ""))
        principal = await principal_from_token(db, token)
    except (ApiError, TimeoutError, ValueError, AttributeError):
        await websocket.close(code=4401)
        return
    except WebSocketDisconnect:
        return

    pubsub = redis.pubsub()
    await pubsub.subscribe(channel(principal.organization_id))

    async def forward() -> None:
        async for message in pubsub.listen():
            if message["type"] != "message":
                continue
            data = json.loads(message["data"])
            if principal.role == Role.AGENT \
                    and data["job"].get("createdBy") != str(principal.user_id):
                continue
            await websocket.send_json(data)

    async def receive() -> None:
        while True:
            await websocket.receive_text()

    async def expire() -> None:
        # Close so the client reconnects with a fresh token (revocation, role changes).
        await asyncio.sleep(MAX_CONNECTION_SECONDS)

    try:
        await websocket.send_json({"type": "ready"})
        tasks = [asyncio.create_task(t()) for t in (forward, receive, expire)]
        _, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in pending:
            task.cancel()
        for task in tasks:
            with contextlib.suppress(BaseException):
                await task
    finally:
        await pubsub.aclose()
        with contextlib.suppress(Exception):
            await websocket.close()
