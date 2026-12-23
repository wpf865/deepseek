import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { api } from "../api";

function Markdown({ text }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
      {text || ""}
    </ReactMarkdown>
  );
}

export default function Chat() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [deepThinking, setDeepThinking] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("deepseek-chat");
  const [streaming, setStreaming] = useState(false);
  const [balance, setBalance] = useState(null);
  const [me, setMe] = useState(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [error, setError] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    api.me().then(setMe).catch(() => logout());
    api.listModels().then(setModels).catch(() => {});
    refreshConversations();
    refreshBalance();
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    navigate("/login");
  }

  async function refreshConversations() {
    try {
      setConversations(await api.listConversations());
    } catch {
      /* ignore */
    }
  }

  async function refreshBalance() {
    const b = await api.balance();
    setBalance(b);
  }

  async function openConversation(id) {
    setActiveId(id);
    setMessages(await api.listMessages(id));
  }

  async function newConversation() {
    const conv = await api.createConversation();
    setActiveId(conv.id);
    setMessages([]);
    refreshConversations();
  }

  async function removeConversation(id) {
    await api.deleteConversation(id);
    if (id === activeId) {
      setActiveId(null);
      setMessages([]);
    }
    refreshConversations();
  }

  async function saveApiKey() {
    await api.updateApiKey(apiKeyInput);
    setShowKeyModal(false);
    setApiKeyInput("");
    setMe(await api.me());
    refreshBalance();
  }

  async function send(text, overrides = {}) {
    const content = text ?? input.trim();
    if (!content || streaming) return;
    setInput("");
    setError("");

    let convId = activeId;
    if (!convId) {
      const conv = await api.createConversation();
      convId = conv.id;
      setActiveId(conv.id);
      refreshConversations();
    }

    const userMsg = { role: "user", content };
    const placeholder = {
      role: "assistant",
      content: "",
      reasoning_content: "",
      search_context: null,
    };
    setMessages((prev) => [...prev, userMsg, placeholder]);
    setStreaming(true);

    const idx = messages.length;
    const patch = (fn) =>
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = fn({ ...next[next.length - 1] });
        return next;
      });

    try {
      await api.streamChat(
        {
          conversation_id: convId,
          message: content,
          model: overrides.model || selectedModel,
          deep_thinking: overrides.deepThinking ?? deepThinking,
          web_search: overrides.webSearch ?? webSearch,
        },
        {
          onToken: (t) => patch((m) => ({ ...m, content: m.content + t })),
          onReasoning: (t) =>
            patch((m) => ({ ...m, reasoning_content: m.reasoning_content + t })),
          onSearch: (results) =>
            patch((m) => ({ ...m, search_context: results })),
          onError: (e) => {
            setError(e.message);
            setStreaming(false);
          },
          onDone: () => {
            setStreaming(false);
            refreshConversations();
          },
        }
      );
    } catch (e) {
      patch((m) => ({ ...m, content: m.content || e.message }));
      setError(e.message);
      setStreaming(false);
    }
  }

  function regenerate() {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser || streaming) return;
    setMessages((prev) => prev.slice(0, -1));
    send(lastUser.content, {});
  }

  return (
    <div className="chat-layout">
      <aside className="sidebar">
        <button className="new-chat-btn" onClick={newConversation}>
          ＋ 新建对话
        </button>
        <div className="conv-list">
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`conv-item ${c.id === activeId ? "active" : ""}`}
              onClick={() => openConversation(c.id)}
            >
              <span className="conv-title">{c.title}</span>
              <span
                className="conv-del"
                onClick={(e) => {
                  e.stopPropagation();
                  removeConversation(c.id);
                }}
              >
                ×
              </span>
            </div>
          ))}
        </div>
        <div className="sidebar-footer">
          <div className="balance">
            余额：{balance ? `${balance.currency} ${balance.total}` : "未设置 API Key"}
          </div>
          <div className="footer-links">
            <span className="link" onClick={() => setShowKeyModal(true)}>
              更换 API Key
            </span>
            <span className="link" onClick={logout}>
              退出登录
            </span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <div className="messages" ref={listRef}>
          {messages.length === 0 && (
            <div className="empty-tip">你好，{me?.username || "朋友"}！输入问题开始对话。</div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg-row ${m.role}`}>
              <div className="msg-bubble">
                {m.role === "assistant" && m.reasoning_content && (
                  <details className="reasoning" open>
                    <summary>深度思考过程</summary>
                    <div className="reasoning-body">{m.reasoning_content}</div>
                  </details>
                )}
                {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
                {m.role === "assistant" && m.search_context && (
                  <div className="sources">
                    <div className="sources-title">参考来源：</div>
                    {m.search_context.map((s, j) => (
                      <a key={j} href={s.url} target="_blank" rel="noreferrer">
                        [{j + 1}] {s.title}
                      </a>
                    ))}
                  </div>
                )}
                {m.role === "assistant" && i === messages.length - 1 && m.content && (
                  <div className="msg-actions">
                    <button
                      onClick={() => navigator.clipboard.writeText(m.content)}
                    >
                      复制
                    </button>
                    <button onClick={regenerate}>重新生成</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && <div className="error-bar">{error}</div>}

        <div className="input-area">
          <textarea
            className="input-box"
            placeholder="输入你的问题，Enter 发送 / Shift+Enter 换行"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="input-toolbar">
            <button
              className={`toggle ${deepThinking ? "on" : ""}`}
              onClick={() => setDeepThinking(!deepThinking)}
            >
              深度思考
            </button>
            <button
              className={`toggle ${webSearch ? "on" : ""}`}
              onClick={() => setWebSearch(!webSearch)}
            >
              联网搜索
            </button>
            <div className="toolbar-right">
              <select
                className="model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <button
                className="send-btn"
                disabled={streaming}
                onClick={() => send()}
              >
                {streaming ? "…" : "↑"}
              </button>
            </div>
          </div>
        </div>
      </main>

      {showKeyModal && (
        <div className="modal-mask" onClick={() => setShowKeyModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>更换 API Key</h3>
            <p className="modal-hint">在 DeepSeek 开放平台申请的 sk- 开头密钥</p>
            <input
              type="password"
              placeholder="sk-xxxxxxxx"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
            />
            <div className="modal-actions">
              <button onClick={() => setShowKeyModal(false)}>取消</button>
              <button className="primary-btn" onClick={saveApiKey}>
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}