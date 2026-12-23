import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../api";

export default function Register() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.register(username, password);
      localStorage.setItem("token", res.token);
      localStorage.setItem("username", res.username);
      navigate("/chat");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>创建账户</h1>
        <p className="auth-subtitle">用户名至少3位，密码至少6位</p>
        {error && <div className="auth-error">{error}</div>}
        <input
          placeholder="用户名"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />
        <input
          type="password"
          placeholder="密码"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" className="primary-btn">
          注册并登录
        </button>
        <p className="auth-switch">
          已有账户？ <Link to="/login">去登录</Link>
        </p>
      </form>
    </div>
  );
}