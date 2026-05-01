"""
Sliding Window Log rate limiter.

Accurate to the millisecond — no burst allowed at window boundaries
(unlike fixed-window counters). Single-process in-memory implementation
suitable for Render free-tier single-instance deployments. Swap the
backing store for Redis when moving to multi-instance Kubernetes.
"""

import time
from collections import defaultdict, deque
from threading import Lock


class SlidingWindowRateLimiter:
    """
    Thread-safe sliding window log rate limiter.

    Args:
        max_requests:    Maximum allowed requests per window.
        window_seconds:  Width of the sliding window in seconds.

    Usage:
        limiter = SlidingWindowRateLimiter(max_requests=60, window_seconds=60)
        allowed, retry_after = limiter.is_allowed("192.168.1.1")
        if not allowed:
            raise HTTPException(429, headers={"Retry-After": str(retry_after)})
    """

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window = window_seconds
        self._store: dict[str, deque] = defaultdict(deque)
        self._lock = Lock()

    def is_allowed(self, key: str) -> tuple[bool, int]:
        """
        Check if the request identified by `key` is within the rate limit.

        Returns:
            (True, 0)             — request allowed
            (False, retry_after)  — request denied; retry_after is seconds
                                    until the oldest entry expires
        """
        now = time.monotonic()
        cutoff = now - self.window

        with self._lock:
            window = self._store[key]

            # Evict timestamps outside the current window
            while window and window[0] < cutoff:
                window.popleft()

            if len(window) >= self.max_requests:
                retry_after = int(self.window - (now - window[0])) + 1
                return False, retry_after

            window.append(now)
            return True, 0

    def remaining(self, key: str) -> int:
        """Return remaining requests in the current window for a key."""
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            window = self._store[key]
            while window and window[0] < cutoff:
                window.popleft()
            return max(0, self.max_requests - len(window))

    def reset_at(self, key: str) -> int:
        """
        Return the Unix timestamp at which the window resets
        (i.e. when the oldest entry in the window expires).
        """
        with self._lock:
            window = self._store[key]
            if not window:
                return int(time.time())
            oldest = window[0]
            now = time.monotonic()
            unix_now = time.time()
            return int(unix_now + (oldest + self.window - now))

    def cleanup(self) -> int:
        """
        Evict all expired windows. Call periodically (e.g. from a background task)
        to prevent unbounded memory growth. Returns number of keys removed.
        """
        now = time.monotonic()
        cutoff = now - self.window
        removed = 0
        with self._lock:
            dead_keys = [
                k for k, dq in self._store.items()
                if not dq or dq[-1] < cutoff
            ]
            for k in dead_keys:
                del self._store[k]
                removed += 1
        return removed


# Module-level singleton — shared across all requests in the same process
quick_ats_limiter = SlidingWindowRateLimiter(max_requests=60, window_seconds=60)
