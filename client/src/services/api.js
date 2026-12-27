import axios from "axios";

import { API_BASE_URL } from "./urls.js";

export const TOKEN_KEY = "krikbuzz_token";

const api = axios.create({
  baseURL: API_BASE_URL,

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT to API requests
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Existing Module 1 APIs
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

// Module 2 authentication APIs
export const signupUser = async (data) => {
  const response = await api.post(
    "/auth/signup",
    data
  );

  return response.data;
};

export const loginUser = async (data) => {
  const response = await api.post(
    "/auth/login",
    data
  );

  return response.data;
};

export const getCurrentUser = async () => {
  const response = await api.get("/auth/me");

  return response.data;
};

export const getBalls = async (
  matchId,
  since = 0
) => {
  const response = await api.get(
    `/matches/${encodeURIComponent(matchId)}/balls`,
    {
      params: {
        since,
      },
    }
  );

  return response.data;
};

export const getPredictionWindow = async (
  matchId
) => {
  const response = await api.get(
    `/matches/${encodeURIComponent(matchId)}/predictions/window`
  );

  return response.data;
};

export const submitMatchPrediction =
  async (matchId, prediction) => {
    const response = await api.post(
      `/matches/${encodeURIComponent(matchId)}/predictions`,

      prediction
    );

    return response.data;
  };

export const getMyPredictions = async (
  matchId
) => {
  const response = await api.get(
    `/matches/${encodeURIComponent(matchId)}/predictions`
  );

  return response.data;
};

export const getMatchLeaderboard =
  async (matchId) => {
    const response = await api.get(
      `/matches/${encodeURIComponent(matchId)}/leaderboard`
    );

    return response.data;
  };

export const getChatHistory = async (
  matchId,

  limit = 50
) => {
  const response = await api.get(
    `/matches/${encodeURIComponent(matchId)}/chat`,

    {
      params: {
        limit,
      },
    }
  );

  return response.data;
};

export const sendChatMessage =
  async (matchId, text) => {
    const response = await api.post(
      `/matches/${encodeURIComponent(matchId)}/chat`,

      {
        text,
      }
    );

    return response.data;
  };

export async function askMatchQuestion(
  matchId,
  question
) {
  const { data } = await api.post(
    `/matches/${encodeURIComponent(matchId)}/ask`,
    {
      question,
    }
  );

  return data;
}

export async function getInningsSummaries(
  matchId,
  signal
) {
  const { data } = await api.get(
    `/matches/${encodeURIComponent(matchId)}/summaries`,

    {
      signal,
    }
  );

  return data.summaries;
}

export default api;
