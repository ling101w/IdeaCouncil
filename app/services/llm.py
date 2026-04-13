import os
import json
import re
import httpx
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv()


def _get_config():
    from urllib.parse import urlparse
    raw_url = (os.getenv("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
    parsed = urlparse(raw_url)
    # 如果路径为空或只是 /，自动补 /v1（大多数中转站的标准路径）
    if not parsed.path or parsed.path == "/":
        base_url = raw_url + "/v1"
    else:
        base_url = raw_url
    api_key = os.getenv("OPENAI_API_KEY", "")
    model = os.getenv("MODEL_NAME") or os.getenv("OPENAI_MODEL") or "gpt-4o-mini"
    return base_url, api_key, model


def call_llm(prompt: str, output_schema: type[BaseModel], temperature: float = 0.7) -> BaseModel:
    base_url, api_key, model = _get_config()

    schema_str = json.dumps(output_schema.model_json_schema(), ensure_ascii=False, indent=2)
    full_prompt = (
        f"{prompt}\n\n"
        f"---\n"
        f"请严格按照以下 JSON Schema 格式输出，只输出一个合法的 JSON 对象，"
        f"不要包含任何解释或 markdown 代码块：\n"
        f"{schema_str}"
    )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": full_prompt}],
        "temperature": temperature,
    }

    payload["stream"] = False

    with httpx.Client(timeout=180.0) as client:
        resp = client.post(
            f"{base_url}/chat/completions",
            headers=headers,
            json=payload,
        )
        resp.raise_for_status()

    raw = resp.text.strip()
    print(f"[LLM DEBUG] status={resp.status_code} content-type={resp.headers.get('content-type')} body={repr(raw[:300])}")

    if not raw:
        raise ValueError("API 返回了空响应体")

    if raw.startswith("data:"):
        # SSE 流式响应，逐行拼接 content
        parts = []
        for line in raw.splitlines():
            line = line.strip()
            if not line.startswith("data:"):
                continue
            chunk_str = line[5:].strip()
            if chunk_str == "[DONE]":
                break
            try:
                chunk = json.loads(chunk_str)
                text = chunk["choices"][0].get("delta", {}).get("content") or ""
                if text:
                    parts.append(text)
            except Exception:
                continue
        content = "".join(parts).strip()
    else:
        data = json.loads(raw)
        content = data["choices"][0]["message"]["content"].strip()

    match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', content)
    if match:
        content = match.group(1).strip()

    try:
        return output_schema.model_validate_json(content)
    except Exception:
        obj_match = re.search(r'\{[\s\S]*\}', content)
        if obj_match:
            return output_schema.model_validate_json(obj_match.group(0))
        raise ValueError(f"无法解析 LLM 返回的 JSON: {content[:300]}")


def load_prompt(template_name: str) -> str:
    prompt_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts")
    filepath = os.path.join(prompt_dir, f"{template_name}.txt")
    with open(filepath, "r", encoding="utf-8") as f:
        return f.read()


def format_prompt(template: str, **kwargs) -> str:
    return template.format(**kwargs)
