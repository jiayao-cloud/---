from __future__ import annotations

import httpx


class OpenAICompatibleClient:
    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout_seconds: int = 60,
        max_connections: int = 100,
        max_keepalive_connections: int = 20,
    ):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout_seconds
        self.max_connections = max_connections
        self.max_keepalive_connections = max_keepalive_connections
        self._client: httpx.Client | None = None

    def __enter__(self) -> "OpenAICompatibleClient":
        self._client = httpx.Client(
            timeout=self.timeout,
            limits=httpx.Limits(
                max_connections=self.max_connections,
                max_keepalive_connections=self.max_keepalive_connections,
            ),
        )
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        if self._client is not None:
            self._client.close()
            self._client = None

    def _get_client(self) -> httpx.Client:
        if self._client is None:
            self._client = httpx.Client(
                timeout=self.timeout,
                limits=httpx.Limits(
                    max_connections=self.max_connections,
                    max_keepalive_connections=self.max_keepalive_connections,
                ),
            )
        return self._client

    def _post_chat(self, messages: list[dict]) -> str:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": 0.7,
            "max_tokens": 512,
        }

        client = self._get_client()
        url = f"{self.base_url}/chat/completions"
        try:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
        except httpx.HTTPStatusError as e:
            status = e.response.status_code
            body_preview = e.response.text[:300].replace("\n", " ")
            if status == 404:
                hint = (
                    " endpoint not found. 请确认 Base URL 是否为 OpenAI 兼容地址，"
                    "例如 Ollama 常用 http://127.0.0.1:11434/v1"
                )
            else:
                hint = ""
            raise RuntimeError(f"HTTP {status} at {url}. body={body_preview}{hint}") from e

        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()

    def generate(self, prompt: str) -> str:
        messages = [{"role": "user", "content": prompt}]
        return self._post_chat(messages)

    def generate_with_image(self, prompt: str, image_data_url: str) -> str:
        """向支持 OpenAI Chat Completions 多模态格式的模型发送图文输入。"""
        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": image_data_url}},
                ],
            }
        ]
        return self._post_chat(messages)
