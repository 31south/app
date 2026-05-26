"""Unified vision dispatcher - selects Gemini or HF based on VISION_PROVIDER env var."""
import os
import logging
from . import gemini_vision, hf_vision

logger = logging.getLogger(__name__)


def _provider() -> str:
    return (os.environ.get("VISION_PROVIDER", "gemini") or "gemini").lower()


async def analyze_frame(image_base64: str, mode: str = "passive") -> dict:
    """Dispatch frame analysis to the configured vision provider (gemini | hf).

    Falls back to Gemini if HF is selected but unavailable / fails.
    """
    provider = _provider()
    if provider == "hf":
        try:
            result = await hf_vision.analyze_frame(image_base64, mode=mode)
            result["_provider"] = "hf"
            return result
        except Exception as e:
            logger.warning("HF vision failed, falling back to Gemini: %s", e)
            result = await gemini_vision.analyze_frame(image_base64, mode=mode)
            result["_provider"] = "gemini_fallback"
            return result
    # default: gemini
    result = await gemini_vision.analyze_frame(image_base64, mode=mode)
    result["_provider"] = "gemini"
    return result
