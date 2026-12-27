import {
  useRef,
  useState,
} from "react";

import {
  Sparkles,
  Send,
  Database,
  LoaderCircle,
  Mic,
  MicOff,
} from "lucide-react";

import {
  askMatchQuestion,
} from "../services/api.js";

import useSpeechInput from "../hooks/useSpeechInput.js";

import "./MatchAI.css";

const suggestions = [
  "Who is the top scorer?",
  "What is the current score?",
  "What is the run rate?",
  "What happened in the last over?",
  "How many runs are needed?",
];

export default function AskMatchPanel({
  matchId,
}) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [askedQuestion, setAskedQuestion] =
    useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const pending = useRef(false);

  const speech = useSpeechInput();

  async function submitQuestion(value) {
    const text = value.trim();

    if (
      pending.current ||
      !text ||
      text.length > 240
    ) {
      return;
    }

    pending.current = true;

    setLoading(true);
    setError("");
    setResult(null);
    setAskedQuestion(text);

    try {
      const response = await askMatchQuestion(
        matchId,
        text
      );

      setResult(response);
      setQuestion("");
    } catch (error) {
      setError(
        error.response?.data?.error ||
          "Unable to answer right now. Please try again."
      );
    } finally {
      setLoading(false);
      pending.current = false;
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitQuestion(question);
  }

  return (
    <section
      className="match-ai-card"
      aria-labelledby="ask-match-title"
    >
      <header className="match-ai-header">
        <div className="match-ai-icon">
          <Sparkles
            size={22}
            aria-hidden="true"
          />
        </div>

        <div>
          <h2 id="ask-match-title">
            Ask the Match
          </h2>

          <p>
            Answers powered by live match data
          </p>
        </div>
      </header>

      <div className="match-ai-suggestions">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="match-ai-chip"
            disabled={loading}
            onClick={() =>
              submitQuestion(suggestion)
            }
          >
            {suggestion}
          </button>
        ))}
      </div>

      <div
        className="match-ai-conversation"
        aria-live="polite"
        aria-busy={loading}
      >
        {askedQuestion && (
          <div className="match-ai-question">
            {askedQuestion}
          </div>
        )}

        {loading && (
          <div
            className="match-ai-loading"
            role="status"
          >
            <LoaderCircle
              size={18}
              className="match-ai-spinner"
              aria-hidden="true"
            />

            Reading the match data...
          </div>
        )}

        {result && (
          <article className="match-ai-answer">
            <p>{result.answer}</p>

            <div className="match-ai-source">
              <Database
                size={14}
                aria-hidden="true"
              />

              {result.intent === "unknown"
                ? "Question not supported by stored data"
                : `Verified match data · Delivery #${result.asOfSeq}`}
            </div>
          </article>
        )}

        {error && (
          <p
            className="match-ai-error"
            role="alert"
          >
            {error}
          </p>
        )}

        {!askedQuestion && (
          <p className="match-ai-empty">
            Select a suggestion or ask a
            question about this live match.
          </p>
        )}
      </div>

      <form
        className="match-ai-form"
        onSubmit={handleSubmit}
      >
        <input
          type="text"
          value={question}
          maxLength={240}
          aria-label="Ask a question about the match"
          placeholder="Ask about the match..."
          disabled={loading}
          onChange={(event) =>
            setQuestion(event.target.value)
          }
        />

        {speech.supported && (
          <button
            type="button"
            aria-label={
              speech.listening
                ? "Stop voice recording"
                : "Speak your question"
            }
            disabled={loading}
            onClick={() => {
              if (speech.listening) {
                speech.stop();
              } else {
                speech.start(setQuestion);
              }
            }}
          >
            {speech.listening ? (
              <MicOff size={18} />
            ) : (
              <Mic size={18} />
            )}
          </button>
        )}

        <button
          type="submit"
          aria-label="Send question"
          disabled={
            loading || !question.trim()
          }
        >
          <Send
            size={19}
            aria-hidden="true"
          />
        </button>
      </form>

      {speech.listening && (
        <p role="status">
          Listening to your question...
        </p>
      )}

      {speech.error && (
        <p role="alert">
          {speech.error}
        </p>
      )}
    </section>
  );
}
