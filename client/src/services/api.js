import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

export const getHealth = async () => {
  const response = await api.get("/health");

  return response.data;
};

export const getMatches = async () => {
  const response = await api.get("/matches");

  return response.data;
};

export const getMatch = async (matchId) => {
  const response = await api.get(
    `/matches/${encodeURIComponent(matchId)}`
  );

  return response.data;
};

export default api;