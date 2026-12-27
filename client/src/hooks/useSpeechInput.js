import {
  useEffect,
  useRef,
  useState,
} from "react";

export default function useSpeechInput() {
  const Recognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  const recognitionRef =
    useRef(null);

  const [listening, setListening] =
    useState(false);

  const [error, setError] =
    useState("");

  function start(onResult) {
    if (
      !Recognition ||
      recognitionRef.current
    ) {
      return;
    }

    setError("");

    try {
      const recognition =
        new Recognition();

      recognition.lang = "en-IN";

      recognition.interimResults =
        false;

      recognition.maxAlternatives =
        1;

      recognition.continuous =
        false;

      recognitionRef.current =
        recognition;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        const text =
          event.results?.[0]?.[0]?.transcript;

        if (text) {
          onResult(
            text.trim().slice(0, 240)
          );
        }
      };

      recognition.onerror = (event) => {
        setError(
          event.error === "not-allowed"
            ? "Microphone permission was denied."
            : "Voice recognition failed. You can still type your question."
        );
      };

      recognition.onend = () => {
        recognitionRef.current = null;

        setListening(false);
      };

      recognition.start();
    } catch {
      recognitionRef.current = null;

      setListening(false);

      setError(
        "Unable to start microphone."
      );
    }
  }

  function stop() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Recognition may already have ended.
    }
  }

  useEffect(() => {
    return () => {
      const recognition =
        recognitionRef.current;

      if (recognition) {
        recognition.onstart = null;
        recognition.onend = null;
        recognition.onresult = null;
        recognition.onerror = null;

        recognition.abort();
      }

      recognitionRef.current = null;
    };
  }, []);

  return {
    supported: Boolean(Recognition),
    listening,
    error,
    start,
    stop,
  };
}
