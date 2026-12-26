import re

SECRET = re.compile(r"(?i)(password|passwd|token|secret|cookie|authorization|otp)(\s*[=:]\s*)\S+")


def redact(message: str, known_secrets: list[str] | None = None) -> str:
    """Strip anything that looks like, or is, a credential before it is logged."""
    for value in known_secrets or []:
        if len(value) >= 4:
            message = message.replace(value, "[redacted]")
    return SECRET.sub(r"\1\2[redacted]", message)[:1000]
