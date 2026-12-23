function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token || ""}`,
  };
}

async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `请求失败(${res.status})`);
  return data;
}

export const api = {
  register: (username, password) =>
    fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    }).then(parse),

  login: (username, password) =>
    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    }).then(parse),

  me: () => fetch("/api/auth/me", { headers: authHeaders() }).then(parse),

  updateApiKey: (api_key) =>
    fetch("/api/auth/api-key", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ api_key }),
    }).then(parse),

  listConversations: () =>
    fetch("/api/conversations", { headers: authHeaders() }).then(parse),

  createConversation: () =>
    fetch("/api/conversations", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({}),
    }).then(parse),

  deleteConversation: (id) =>
    fetch(`/api/conversations/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    }).then(parse),

  listMessages: (id) =>
    fetch(`/api/conversations/${id}/messages`, { headers: authHeaders() }).then(
      parse
    ),

  listModels: () => fetch("/api/models", { headers: authHeaders() }).then(parse),

  balance: () =>
    fetch("/api/balance", { headers: authHeaders() })
      .then(parse)
      .catch(() => null),

  streamChat: async (payload, handlers) => {
    const res = await fetch("/api/chat/stream", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "流式请求失败");
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf("\n\n")) >= 0) {
        const raw = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        let event = "message";
        let data = "";
        for (const line of raw.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data = line.slice(5).trim();
        }
        if (!data) continue;
        let parsed;
        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }
        if (event === "token") handlers.onToken?.(parsed.content);
        else if (event === "reasoning") handlers.onReasoning?.(parsed.content);
        else if (event === "search") handlers.onSearch?.(parsed.results);
        else if (event === "done") handlers.onDone?.(parsed);
        else if (event === "error") handlers.onError?.(new Error(parsed.detail));
      }
    }
  },
};