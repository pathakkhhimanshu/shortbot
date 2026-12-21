"""Stage 1: Script generation with strict JSON schema validation and LLM fallback chain."""

from __future__ import annotations

import json
import logging
import re
from dataclasses import asdict, dataclass, field
from typing import Any, Callable

import jsonschema
import requests

from shortsbot.config import Config, retry_with_backoff

logger = logging.getLogger("shortsbot.script")

VALID_PACES = ("slow", "normal", "fast")

NARRATION_LINE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["text", "pause_after_ms", "pace", "emphasis_word"],
    "additionalProperties": False,
    "properties": {
        "text": {"type": "string", "minLength": 2},
        "pause_after_ms": {"type": "integer", "minimum": 0, "maximum": 3000},
        "pace": {"type": "string", "enum": list(VALID_PACES)},
        "emphasis_word": {"type": "string"},
    },
}

SCRIPT_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["title", "description", "hashtags", "scenes"],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 5, "maxLength": 69},
        "description": {"type": "string", "minLength": 10},
        "hashtags": {
            "type": "array",
            "minItems": 3,
            "maxItems": 10,
            "items": {"type": "string", "minLength": 2},
        },
        "scenes": {
            "type": "array",
            "minItems": 6,
            "maxItems": 8,
            "items": {
                "type": "object",
                "required": ["narration", "search_query"],
                "additionalProperties": False,
                "properties": {
                    "narration": {"type": "string", "minLength": 8},
                    "search_query": {"type": "string", "minLength": 3},
                    "lines": {
                        "type": "array",
                        "minItems": 1,
                        "items": NARRATION_LINE_SCHEMA,
                    },
                },
            },
        },
    },
}


@dataclass
class NarrationLine:
    text: str
    pause_after_ms: int = 280
    pace: str = "normal"
    emphasis_word: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "text": self.text,
            "pause_after_ms": int(self.pause_after_ms),
            "pace": self.pace,
            "emphasis_word": self.emphasis_word,
        }


@dataclass
class Scene:
    narration: str
    search_query: str
    lines: list[NarrationLine] = field(default_factory=list)

    @property
    def effective_lines(self) -> list[NarrationLine]:
        """Return structured narration lines, or wrap plain narration as one default line."""
        if self.lines:
            return self.lines
        return [NarrationLine(text=self.narration.strip())]


@dataclass
class ScriptResult:
    topic: str
    title: str
    description: str
    hashtags: list[str]
    scenes: list[Scene]
    provider: str

    @property
    def total_words(self) -> int:
        return sum(count_words(s.narration) for s in self.scenes)

    @property
    def full_narration(self) -> str:
        return " ".join(s.narration.strip() for s in self.scenes)

    @property
    def narration_lines(self) -> list[NarrationLine]:
        """Flatten all scenes into ordered spoken narration lines."""
        out: list[NarrationLine] = []
        for s in self.scenes:
            out.extend(s.effective_lines)
        return out

    def to_dict(self) -> dict[str, Any]:
        return {
            "topic": self.topic,
            "title": self.title,
            "description": self.description,
            "hashtags": self.hashtags,
            "scenes": [asdict(s) for s in self.scenes],
            "narration_lines": [ln.to_dict() for ln in self.narration_lines],
            "provider": self.provider,
            "total_words": self.total_words,
        }


def count_words(text: str) -> int:
    """Count spoken words in text."""
    return len(re.findall(r"\b[\w']+\b", text))


def check_banned_words(data: dict[str, Any], banned_words: list[str]) -> list[str]:
    """Return any banned phrases found across title, description, or scene narrations."""
    if not banned_words:
        return []
    haystack_parts = [
        str(data.get("title", "")),
        str(data.get("description", "")),
        " ".join(str(s.get("narration", "")) for s in data.get("scenes", [])),
    ]
    haystack = " ".join(haystack_parts).lower()
    hits = [w for w in banned_words if w.lower() in haystack]
    return hits


def _normalize_hashtags(tags: list[str]) -> list[str]:
    normalized: list[str] = []
    seen: set[str] = set()
    for raw in tags:
        clean = re.sub(r"[^\w]", "", raw.lstrip("#"))
        if not clean:
            continue
        tag = f"#{clean}"
        if tag.lower() not in seen:
            seen.add(tag.lower())
            normalized.append(tag)
    if "#shorts" not in seen:
        normalized.insert(0, "#Shorts")
    return normalized[:8]


def _normalize_search_query(query: str) -> str:
    words = re.findall(r"[A-Za-z0-9]+", query)
    if len(words) < 2:
        words.extend(["nature", "cinematic"][: 2 - len(words)])
    return " ".join(words[:3]).lower()


def _normalize_lines_payload(scene_dict: dict[str, Any], default_pause_ms: int = 280) -> list[dict[str, Any]]:
    """Return validated line dicts for a scene, synthesizing one from narration if absent."""
    raw_lines = scene_dict.get("lines")
    if isinstance(raw_lines, list) and raw_lines:
        cleaned: list[dict[str, Any]] = []
        for item in raw_lines:
            text = str(item.get("text", "")).strip()
            if not text:
                continue
            pace = str(item.get("pace", "normal")).strip().lower()
            if pace not in VALID_PACES:
                pace = "normal"
            pause_ms = max(0, min(3000, int(item.get("pause_after_ms", default_pause_ms))))
            emphasis = str(item.get("emphasis_word", "") or "").strip()
            cleaned.append(
                {
                    "text": text,
                    "pause_after_ms": pause_ms,
                    "pace": pace,
                    "emphasis_word": emphasis,
                }
            )
        if cleaned:
            return cleaned
    narration = str(scene_dict.get("narration", "")).strip()
    return [
        {
            "text": narration,
            "pause_after_ms": default_pause_ms,
            "pace": "normal",
            "emphasis_word": "",
        }
    ]


def scene_from_dict(data: dict[str, Any]) -> Scene:
    """Reconstruct a Scene dataclass (with optional NarrationLine list) from JSON dict."""
    raw_lines = data.get("lines") or []
    lines = [
        NarrationLine(
            text=str(ln["text"]).strip(),
            pause_after_ms=int(ln.get("pause_after_ms", 280)),
            pace=str(ln.get("pace", "normal")),
            emphasis_word=str(ln.get("emphasis_word", "") or ""),
        )
        for ln in raw_lines
        if isinstance(ln, dict) and str(ln.get("text", "")).strip()
    ]
    narration = str(data.get("narration", "")).strip()
    if not narration and lines:
        narration = " ".join(ln.text for ln in lines)
    return Scene(
        narration=narration,
        search_query=str(data.get("search_query", "cinematic nature")).strip(),
        lines=lines,
    )


def enforce_word_limits(
    scenes: list[dict[str, Any]],
    min_words: int = 90,
    max_words: int = 130,
) -> list[dict[str, Any]]:
    """Trim or pad scenes at sentence boundaries so total words stay within [min_words, max_words]."""
    adjusted: list[dict[str, Any]] = []
    for s in scenes:
        item = {
            "narration": str(s.get("narration", "")).strip(),
            "search_query": _normalize_search_query(str(s.get("search_query", "cinematic nature"))),
        }
        if isinstance(s.get("lines"), list) and s["lines"]:
            item["lines"] = [dict(ln) for ln in s["lines"]]
            if not item["narration"]:
                item["narration"] = " ".join(str(ln.get("text", "")).strip() for ln in item["lines"]).strip()
        adjusted.append(item)

    total = sum(count_words(s["narration"]) for s in adjusted)

    # Trim longest middle scenes at whole-sentence boundaries first (preserve hook & echo ending)
    while total > max_words:
        candidates = list(range(1, len(adjusted) - 1)) or list(range(len(adjusted)))
        idx = max(candidates, key=lambda i: count_words(adjusted[i]["narration"]))
        sc = adjusted[idx]
        if sc.get("lines") and len(sc["lines"]) > 1:
            sc["lines"].pop()
            sc["narration"] = " ".join(str(ln["text"]).strip() for ln in sc["lines"]).strip()
        else:
            sents = [seg.strip() for seg in re.split(r"(?<=[.!?])\s+", sc["narration"]) if seg.strip()]
            if len(sents) > 1:
                sents.pop()
                sc["narration"] = " ".join(sents)
                if sc.get("lines"):
                    sc["lines"][0]["text"] = sc["narration"]
            else:
                words = sc["narration"].split()
                if len(words) <= 6:
                    break
                overage = total - max_words
                keep = max(6, len(words) - overage)
                trimmed = " ".join(words[:keep]).rstrip(",;:")
                if not trimmed.endswith((".", "!", "?")):
                    trimmed += "."
                sc["narration"] = trimmed
                if sc.get("lines"):
                    sc["lines"][0]["text"] = trimmed
        new_total = sum(count_words(s["narration"]) for s in adjusted)
        if new_total == total:
            break
        total = new_total

    # Pad gently with short conversational beats only if severely short
    fillers = [
        {"text": "You'd barely notice it at first.", "pause_after_ms": 260, "pace": "normal", "emphasis_word": "barely"},
        {"text": "That's where things get interesting.", "pause_after_ms": 300, "pace": "normal", "emphasis_word": "interesting"},
        {"text": "Wait until you hear the catch.", "pause_after_ms": 420, "pace": "slow", "emphasis_word": "catch"},
        {"text": "It happens right under your nose.", "pause_after_ms": 260, "pace": "normal", "emphasis_word": "nose"},
    ]
    filler_idx = 0
    while total < min_words and filler_idx < len(fillers):
        idx = min(len(adjusted) - 2, 1 + (filler_idx % max(1, len(adjusted) - 2)))
        f = fillers[filler_idx]
        adjusted[idx]["narration"] = f"{adjusted[idx]['narration']} {f['text']}".strip()
        if adjusted[idx].get("lines") is not None:
            adjusted[idx]["lines"].append(dict(f))
        total = sum(count_words(s["narration"]) for s in adjusted)
        filler_idx += 1

    return adjusted


def validate_script_payload(
    raw_data: Any,
    cfg: Config,
    enforce_limits: bool = False,
) -> dict[str, Any]:
    """Validate script JSON against schema, word bounds, scene count, and banned words."""
    if not isinstance(raw_data, dict):
        raise ValueError("Script root must be a JSON object.")

    # Auto-truncate title slightly only when enforcing, otherwise reject if >= max_title_chars
    data = dict(raw_data)
    if enforce_limits and isinstance(data.get("title"), str):
        data["title"] = data["title"].strip()[: cfg.llm.max_title_chars - 1].strip()

    # Auto-derive scene narration from lines if Pass 2 returned lines without redundant narration string
    if isinstance(data.get("scenes"), list):
        fixed_scenes: list[Any] = []
        for s in data["scenes"]:
            if isinstance(s, dict):
                sc_copy = dict(s)
                if not sc_copy.get("narration") and isinstance(sc_copy.get("lines"), list) and sc_copy["lines"]:
                    sc_copy["narration"] = " ".join(
                        str(ln.get("text", "")).strip() for ln in sc_copy["lines"] if isinstance(ln, dict)
                    ).strip()
                fixed_scenes.append(sc_copy)
            else:
                fixed_scenes.append(s)
        data["scenes"] = fixed_scenes

    try:
        jsonschema.validate(instance=data, schema=SCRIPT_JSON_SCHEMA)
    except jsonschema.ValidationError as exc:
        raise ValueError(f"Schema validation error: {exc.message}") from exc

    title = data["title"].strip()
    if len(title) >= cfg.llm.max_title_chars:
        raise ValueError(
            f"Title must be under {cfg.llm.max_title_chars} chars (got {len(title)})."
        )

    scenes = data["scenes"]
    if not (cfg.llm.min_scenes <= len(scenes) <= cfg.llm.max_scenes):
        raise ValueError(
            f"Expected {cfg.llm.min_scenes}-{cfg.llm.max_scenes} scenes, got {len(scenes)}."
        )

    for i, scene in enumerate(scenes, start=1):
        q_words = re.findall(r"[A-Za-z0-9]+", scene["search_query"])
        if not (2 <= len(q_words) <= 3):
            if enforce_limits:
                scene["search_query"] = _normalize_search_query(scene["search_query"])
            else:
                raise ValueError(
                    f"Scene {i} search_query must be 2-3 concrete visual words, got {scene['search_query']!r}."
                )

    if enforce_limits:
        data["scenes"] = enforce_word_limits(
            scenes, min_words=cfg.llm.min_words, max_words=cfg.llm.max_words
        )

    total_words = sum(count_words(s["narration"]) for s in data["scenes"])
    if not (cfg.llm.min_words <= total_words <= cfg.llm.max_words):
        raise ValueError(
            f"Total narration words must be {cfg.llm.min_words}-{cfg.llm.max_words}, got {total_words}."
        )

    banned_hits = check_banned_words(data, cfg.llm.banned_words)
    if banned_hits:
        raise ValueError(f"Content safety filter triggered banned phrase(s): {banned_hits}")

    for i, s in enumerate(data["scenes"]):
        s["lines"] = _normalize_lines_payload(s, default_pause_ms=cfg.voice.default_pause_ms)

    data["title"] = title
    data["description"] = data["description"].strip()
    data["hashtags"] = _normalize_hashtags([str(h) for h in data["hashtags"]])
    return data


def _extract_json_object(text: str) -> dict[str, Any]:
    """Parse JSON from raw LLM text, stripping markdown fences if present."""
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("LLM output did not parse to a JSON object.")
    return parsed


def _build_story_draft_prompt(topic: str, cfg: Config) -> str:
    """Pass 1 prompt: write the raw human story arc without JSON formatting distractions."""
    return (
        f"Write a gripping 45-55 second spoken story on: {topic!r}.\n"
        f"Niche context: {cfg.niche}.\n\n"
        "Focus ONLY on the story right now (plain text, NO JSON, NO hashtags, NO stock queries):\n"
        "- Start with mystery, stakes, or a vivid feeling in the first sentence—never the answer.\n"
        "- Build tension naturally with a human angle, not a dry list of statistics.\n"
        "- Drop one genuine curiosity question near the middle.\n"
        "- Hold back the main twist until just before the final 10 seconds.\n"
        "- End with a quiet payoff line that echoes the opening line (NO subscribe/follow CTA).\n"
        "- For legends, folklore, or disputed history, use honest phrasing like 'legend says' or 'historians debate'.\n"
        "- Avoid sweeping absolutes like 'never', 'always', 'unbroken', or 'indestructible' unless strictly verified.\n"
    )


def _build_spoken_rewrite_prompt(
    topic: str,
    story_draft: str,
    cfg: Config,
    feedback_error: str | None = None,
) -> str:
    """Pass 2 prompt: rewrite the story draft into spoken-narration JSON lines."""
    prompt = (
        f"Rewrite the story draft below as natural spoken narration for a vertical short on: {topic!r}.\n"
        "It must sound like a sharp human storyteller talking to one friend—NOT someone reading an article.\n\n"
        f"STORY DRAFT:\n{story_draft.strip()}\n\n"
        "Return ONLY valid JSON matching this exact schema:\n"
        "{\n"
        '  "title": "catchy title strictly under 70 characters",\n'
        '  "description": "1-2 engaging sentences summarizing the short",\n'
        '  "hashtags": ["#Shorts", "#Story", "..."],\n'
        '  "scenes": [\n'
        "    {\n"
        '      "search_query": "2-3 concrete visual words",\n'
        '      "lines": [\n'
        "        {\n"
        '          "text": "One short spoken sentence.",\n'
        '          "pause_after_ms": 280,\n'
        '          "pace": "normal",\n'
        '          "emphasis_word": "spoken"\n'
        "        }\n"
        "      ]\n"
        "    }\n"
        "  ]\n"
        "}\n\n"
        "STRICT STORYTELLING & SPOKEN-AUDIO RULES:\n"
        f"- scenes length MUST be between {cfg.llm.min_scenes} and {cfg.llm.max_scenes}.\n"
        "- First line of scene 1 MUST hook in the first 8 words (no 'Did you know').\n"
        "- Keep sentences short and punchy. Use natural contractions (it's, didn't, wasn't, you'll).\n"
        "- Include ONE genuine question near the middle of the script.\n"
        "- Place the twist before the last 10 seconds, and put a dramatic pause_after_ms (650-1000) right before it.\n"
        "- Final line MUST echo the opening hook—NO generic follow/subscribe/comment CTA.\n"
        "- Avoid absolute words ('never', 'always', 'unbroken', 'indestructible'); use 'legend says' or 'historians debate' for disputed facts.\n"
        "- Each line MUST specify:\n"
        "    - pause_after_ms: integer 0-1500 (180-320 normal beat, 450-1000 dramatic silence before twist/reveal).\n"
        "    - pace: 'slow' (hook, twist, ending), 'normal' (setup), or 'fast' (urgent action/build-up).\n"
        "    - emphasis_word: one punchy word from that line's text (or empty string).\n"
        f"- Total spoken words across ALL lines MUST be strictly between {cfg.llm.min_words} and {cfg.llm.max_words}.\n"
        "- Each search_query MUST be 2-3 concrete visual words suitable for stock video search.\n"
        "- Safety: NO copyrighted song lyrics, NO verbatim famous quotes, NO medical advice, NO financial advice.\n"
        "- Return raw JSON only. No markdown commentary.\n"
    )
    if feedback_error:
        prompt += f"\nPREVIOUS ATTEMPT FAILED VALIDATION WITH ERROR:\n{feedback_error}\nFix that issue and return valid JSON."
    return prompt


def _build_script_prompt(topic: str, cfg: Config, feedback_error: str | None = None) -> str:
    """Single-pass fallback prompt returning spoken-narration storytelling JSON."""
    draft_stub = f"Write a suspenseful, conversational story about {topic!r} with a hook, middle question, delayed twist, and echo ending."
    return _build_spoken_rewrite_prompt(topic, draft_stub, cfg, feedback_error=feedback_error)


def _call_gemini(prompt: str, cfg: Config) -> str:
    if not cfg.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{cfg.llm.gemini_model}:generateContent?key={cfg.gemini_api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.7,
            "responseMimeType": "application/json",
        },
    }
    resp = requests.post(url, json=payload, timeout=cfg.llm.timeout_sec)
    resp.raise_for_status()
    body = resp.json()
    candidates = body.get("candidates") or []
    if not candidates:
        raise RuntimeError(f"Gemini returned no candidates: {body}")
    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise RuntimeError("Gemini returned empty text.")
    return text


def _call_ollama(prompt: str, cfg: Config) -> str:
    url = f"{cfg.llm.ollama_base_url.rstrip('/')}/api/generate"
    payload = {
        "model": cfg.llm.ollama_model,
        "prompt": prompt,
        "stream": False,
        "format": "json",
    }
    resp = requests.post(url, json=payload, timeout=cfg.llm.timeout_sec)
    resp.raise_for_status()
    body = resp.json()
    text = str(body.get("response", "")).strip()
    if not text:
        raise RuntimeError("Ollama returned empty response.")
    return text


def _run_llm_with_validation(
    topic: str,
    cfg: Config,
    caller: Callable[[str, Config], str],
    provider_name: str,
) -> ScriptResult:
    feedback: str | None = None
    last_raw: dict[str, Any] | None = None
    max_attempts = max(1, cfg.llm.max_retries)

    # Pass 1: Draft the raw story arc (plain prose, no JSON overhead)
    story_draft: str | None = None
    if cfg.llm.two_pass_script:
        draft_prompt = _build_story_draft_prompt(topic, cfg)
        story_draft = retry_with_backoff(
            lambda p=draft_prompt: caller(p, cfg),
            retries=2,
            base_delay=1.0,
            exceptions=(requests.RequestException, RuntimeError),
            logger=logger,
            label=f"{provider_name} story draft (pass 1)",
        )

    # Pass 2: Rewrite into spoken-narration JSON with pacing, pauses & emphasis
    for attempt in range(1, max_attempts + 1):
        if story_draft is not None:
            prompt = _build_spoken_rewrite_prompt(topic, story_draft, cfg, feedback_error=feedback)
        else:
            prompt = _build_script_prompt(topic, cfg, feedback_error=feedback)
        raw_text = retry_with_backoff(
            lambda p=prompt: caller(p, cfg),
            retries=2,
            base_delay=1.0,
            exceptions=(requests.RequestException, RuntimeError),
            logger=logger,
            label=f"{provider_name} spoken rewrite (pass 2)",
        )
        try:
            parsed = _extract_json_object(raw_text)
            last_raw = parsed
            validated = validate_script_payload(parsed, cfg, enforce_limits=False)
            return ScriptResult(
                topic=topic,
                title=validated["title"],
                description=validated["description"],
                hashtags=validated["hashtags"],
                scenes=[scene_from_dict(s) for s in validated["scenes"]],
                provider=provider_name,
            )
        except (json.JSONDecodeError, ValueError) as exc:
            feedback = str(exc)
            logger.warning(
                "%s validation failed (attempt %d/%d): %s",
                provider_name,
                attempt,
                max_attempts,
                feedback,
            )

    # Final soft enforcement pass if we got structurally valid JSON near word limits
    if last_raw is not None:
        validated = validate_script_payload(last_raw, cfg, enforce_limits=True)
        return ScriptResult(
            topic=topic,
            title=validated["title"],
            description=validated["description"],
            hashtags=validated["hashtags"],
            scenes=[scene_from_dict(s) for s in validated["scenes"]],
            provider=provider_name,
        )

    raise RuntimeError(f"{provider_name} failed to produce a valid script.")


def generate_offline_script(topic: str, cfg: Config) -> ScriptResult:
    """Generate a deterministic, schema-valid script offline without external APIs."""
    clean_topic = re.sub(r"\s+", " ", topic).strip() or "everyday science"
    words_in_topic = re.findall(r"[A-Za-z0-9]+", clean_topic.lower())
    visual_noun = " ".join(words_in_topic[:2]) if len(words_in_topic) >= 2 else (words_in_topic[0] if words_in_topic else "nature")

    title_candidate = f"The Hidden Truth About {clean_topic.title()}"
    if len(title_candidate) >= cfg.llm.max_title_chars:
        title_candidate = clean_topic.title()[: cfg.llm.max_title_chars - 1].strip()
    if len(title_candidate) < 5:
        title_candidate = "Surprising Fact You Missed"

    raw = {
        "title": title_candidate,
        "description": f"Look closer at {clean_topic}—it's not quite what most people assume.",
        "hashtags": ["#Shorts", "#Story", "#Curiosity", "#EverydayMystery"],
        "scenes": [
            {
                "search_query": f"{visual_noun} close up",
                "lines": [
                    {"text": f"You pass {clean_topic} without thinking twice.", "pause_after_ms": 340, "pace": "slow", "emphasis_word": "twice"},
                    {"text": "And it's hiding something weird.", "pause_after_ms": 320, "pace": "normal", "emphasis_word": "weird"},
                ],
            },
            {
                "search_query": "city street morning",
                "lines": [
                    {"text": "On the surface, it looks ordinary.", "pause_after_ms": 220, "pace": "normal", "emphasis_word": "ordinary"},
                    {"text": "No warning signs. Just quiet routine.", "pause_after_ms": 280, "pace": "normal", "emphasis_word": "quiet"},
                ],
            },
            {
                "search_query": "science lab microscope",
                "lines": [
                    {"text": "Some accounts claim it was a total accident.", "pause_after_ms": 240, "pace": "normal", "emphasis_word": "accident"},
                    {"text": "Others debate whether it was planned all along.", "pause_after_ms": 360, "pace": "normal", "emphasis_word": "planned"},
                ],
            },
            {
                "search_query": "person thinking window",
                "lines": [
                    {"text": "So why didn't anyone catch it sooner?", "pause_after_ms": 800, "pace": "slow", "emphasis_word": "sooner"},
                ],
            },
            {
                "search_query": "flowing water slow",
                "lines": [
                    {"text": "Because tiny details pile up fast.", "pause_after_ms": 200, "pace": "fast", "emphasis_word": "fast"},
                    {"text": "And once the shift begins, you can't easily stop it.", "pause_after_ms": 480, "pace": "slow", "emphasis_word": "stop"},
                ],
            },
            {
                "search_query": "clock gears moving",
                "lines": [
                    {"text": "That's the twist most people miss.", "pause_after_ms": 340, "pace": "slow", "emphasis_word": "twist"},
                    {"text": "The smallest crack usually matters most.", "pause_after_ms": 380, "pace": "normal", "emphasis_word": "crack"},
                ],
            },
            {
                "search_query": "glowing light bulb",
                "lines": [
                    {"text": f"Next time you pass {clean_topic}, look twice.", "pause_after_ms": 420, "pace": "slow", "emphasis_word": "twice"},
                ],
            },
        ],
    }
    validated = validate_script_payload(raw, cfg, enforce_limits=True)
    return ScriptResult(
        topic=topic,
        title=validated["title"],
        description=validated["description"],
        hashtags=validated["hashtags"],
        scenes=[scene_from_dict(s) for s in validated["scenes"]],
        provider="offline_template",
    )


def generate_script(topic: str, cfg: Config, offline: bool = False) -> ScriptResult:
    """Generate a validated script using Gemini -> Ollama -> offline template fallback."""
    if offline:
        logger.info("Offline mode enabled; using deterministic script template.")
        return generate_offline_script(topic, cfg)

    if cfg.gemini_api_key:
        try:
            logger.info("Generating script via Gemini (%s)...", cfg.llm.gemini_model)
            return _run_llm_with_validation(topic, cfg, _call_gemini, "gemini")
        except Exception as exc:
            logger.warning("Gemini failed, falling back to Ollama: %s", exc)
    else:
        logger.info("GEMINI_API_KEY not set; trying Ollama fallback.")

    try:
        logger.info("Generating script via Ollama (%s)...", cfg.llm.ollama_model)
        return _run_llm_with_validation(topic, cfg, _call_ollama, "ollama")
    except Exception as exc:
        logger.warning("Ollama failed, falling back to offline template: %s", exc)

    return generate_offline_script(topic, cfg)
