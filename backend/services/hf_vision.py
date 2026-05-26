"""Hugging Face Vision service for SentinelGuard.
Alternative to Gemini - uses HF Inference API with a vision-language model
(default: meta-llama/Llama-3.2-11B-Vision-Instruct).
"""
import os
import json
import re
import logging
from typing import Optional

from huggingface_hub import InferenceClient

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "Qwen/Qwen2.5-VL-7B-Instruct"


def _hf_token() -> str:
    return os.environ.get("HF_TOKEN", "")


def _hf_model() -> str:
    return os.environ.get("HF_VISION_MODEL", DEFAULT_MODEL)


PROMPT_PASSIVE = (
    "You are a calm home-security observer in PASSIVE mode. "
    "Analyze the image and return STRICT JSON only (no markdown). Schema:\n"
    "{\"persons\":[{\"name\":\"<recognized or 'Unknown person'>\",\"appearance\":\"<one short phrase>\"}],"
    "\"vehicles\":[{\"description\":\"<color + body type>\"}],"
    "\"event_type\":\"<normal|person_detected|vehicle_detected|motion|empty>\","
    "\"summary\":\"<one short sentence>\"}"
)

PROMPT_ENHANCED = (
    "You are an alert home-security analyst in ENHANCED (away) mode. "
    "Analyze the image and return STRICT JSON only (no markdown). For each person provide "
    "full appearance detail and behavior; for each vehicle read the license plate if visible. "
    "Classify event as one of: loiter, delivery, suspicious, normal, person_detected, "
    "vehicle_detected, motion, empty. Schema:\n"
    "{\"persons\":[{\"name\":\"<or 'Unknown person'>\",\"appearance\":\"<clothing, height, hair, accessories>\","
    "\"behavior\":\"<what they appear to be doing>\"}],"
    "\"vehicles\":[{\"plate\":\"<or null>\",\"make\":\"<>\",\"model\":\"<>\",\"color\":\"<>\","
    "\"body_type\":\"<sedan|suv|truck|van|etc>\"}],"
    "\"event_type\":\"<see list>\",\"severity\":\"<low|medium|high>\","
    "\"summary\":\"<one detailed sentence>\"}"
)

PROMPT_LOCKDOWN = (
    "You are a high-alert home-security analyst in LOCKDOWN mode. Treat all activity as "
    "potentially hostile. Analyze the image and return STRICT JSON only. Schema:\n"
    "{\"persons\":[{\"name\":\"<or 'Unknown intruder'>\",\"appearance\":\"<full detail>\","
    "\"behavior\":\"<>\",\"threat_level\":\"<low|medium|high|critical>\"}],"
    "\"vehicles\":[{\"plate\":\"<or null>\",\"make\":\"<>\",\"model\":\"<>\",\"color\":\"<>\","
    "\"body_type\":\"<>\",\"threat_level\":\"<low|medium|high|critical>\"}],"
    "\"event_type\":\"<loiter|delivery|suspicious|intrusion|trespass|normal|motion|empty>\","
    "\"severity\":\"<low|medium|high|critical>\",\"alarm_recommended\":<true|false>,"
    "\"authorities_recommended\":<true|false>,\"summary\":\"<one detailed sentence>\"}"
)


def _prompt_for_mode(mode: str) -> str:
    if mode == "lockdown":
        return PROMPT_LOCKDOWN
    if mode == "enhanced":
        return PROMPT_ENHANCED
    return PROMPT_PASSIVE


def _extract_json(text: str) -> dict:
    if not text:
        return {}
    try:
        return json.loads(text)
    except Exception:
        pass
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.MULTILINE)
    try:
        return json.loads(cleaned)
    except Exception:
        pass
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass
    return {"raw": text}


async def analyze_frame(image_base64: str, mode: str = "passive") -> dict:
    """Analyze a single base64-encoded image frame using Hugging Face vision model."""
    token = _hf_token()
    if not token:
        raise RuntimeError("HF_TOKEN is not configured")

    if image_base64.startswith("data:"):
        image_base64 = image_base64.split(",", 1)[-1]

    model = _hf_model()
    client = InferenceClient(token=token)
    prompt = _prompt_for_mode(mode)
    data_url = f"data:image/jpeg;base64,{image_base64}"

    # Use chat completion with vision (OpenAI-compatible message format)
    try:
        completion = client.chat_completion(
            model=model,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            max_tokens=512,
            temperature=0.2,
        )
        text = completion.choices[0].message.content
    except Exception as e:
        logger.exception("HF chat_completion failed")
        raise RuntimeError(f"HF vision call failed: {e}")

    parsed = _extract_json(text if isinstance(text, str) else str(text))
    parsed.setdefault("persons", [])
    parsed.setdefault("vehicles", [])
    parsed.setdefault("event_type", "empty")
    parsed.setdefault("severity", "low")
    parsed.setdefault("summary", "")
    if mode == "lockdown":
        parsed.setdefault("alarm_recommended", False)
        parsed.setdefault("authorities_recommended", False)
    return parsed
