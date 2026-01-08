import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";

// 🎯 Station configuration (with quiz questions)
const STATIONS = [
  {
    id: "IT",
    name: "IT",
    code: "OPENHOUSE:IT",
    position: { x: "50%", y: "10%" },
    question: "How many different specializations does the Diploma of IT have?",
    choices: ["6", "3", "5", "4"],
    correctIndex: 3,
  },
  {
    id: "DS",
    name: "AAA",
    code: "OPENHOUSE:DS",
    position: { x: "20%", y: "40%" },
    question: "Which of the following best describes what Applied AI & Analytics student learn?",
    choices: ["Repairing computer hardware", "Designing websites only", "Writing legal contracts", "Analysing data to discover patterns and insights"],
    correctIndex: 3,
  },
  {
    id: "CLW",
    name: "CLW",
    code: "OPENHOUSE:CLW",
    position: { x: "80%", y: "40%" },
    question: "Why is legal knowledge important in technology today?",
    choices: ["To replace programmers", "To eliminate cybersecurity threats", "To ensure technology use complies with laws and regulations", "To increase computer speed"],
    correctIndex: 2,
  },
  {
    id: "CSF",
    name: "CSF",
    code: "OPENHOUSE:CSF",
    position: { x: "50%", y: "70%" },
    question: "What is the MAIN goal of cybersecurity?",
    choices: ["Protecting systems, networks, and data from cyber attacks", "Improving internet speed", "Designing mobile apps", "Creating animations"],
    correctIndex: 0,
  },
  {
    id: "GENERIC",
    name: "ICT",
    code: "OPENHOUSE:GENERIC",
    position: { x: "30%", y: "85%" },
    question: "Which of the following best describes learning in NP ICT?",
    choices: ["No teamwork involved", "Only self-study", "Hands-on projects and real-world applications", "Mostly theory with written exams"],
    correctIndex: 2,
  },
];

const LS_KEY_PROGRESS = "ohq_progress_v2";
const LS_KEY_COMPLETED = "ohq_completed_v2";

// ✨ Main App Component
export default function OpenHouseAR() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [showCamera, setShowCamera] = useState(true);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(true);
  const [box, setBox] = useState(null);
  const [questionModal, setQuestionModal] = useState(null);
  const [completeAt, setCompleteAt] = useState(() => {
    const saved = localStorage.getItem(LS_KEY_COMPLETED);
    return saved ? Number(saved) : null;
  });

  // 🧩 Track progress per station
  const [progress, setProgress] = useState(() => {
    const saved = localStorage.getItem(LS_KEY_PROGRESS);
    if (saved) return JSON.parse(saved);
    const init = {};
    STATIONS.forEach((s) => (init[s.id] = false));
    return init;
  });

  const completedCount = Object.values(progress).filter(Boolean).length;
  const allDone = completedCount === STATIONS.length;

  // 🎥 Initialize camera + scanner
  useEffect(() => {
    let stop = false;
    let zxingReader = null;

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // ✅ Safe BarcodeDetector test
        if (typeof window.BarcodeDetector === "function") {
          try {
            const test = new window.BarcodeDetector();
            loopBarcodeDetector();
          } catch (e) {
            console.warn("BarcodeDetector broken, fallback to ZXing:", e);
            loopZXing();
          }
        } else {
          console.warn("BarcodeDetector missing, fallback to ZXing");
          loopZXing();
        }
      } catch (err) {
        console.error("Camera setup failed:", err);
        setError("Unable to access camera. Please allow permissions.");
      }
    }

    async function loopBarcodeDetector() {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const video = videoRef.current;
      const tick = async () => {
        if (stop || !active) return;
        try {
          const barcodes = await detector.detect(video);
          if (barcodes?.length) {
            const best = barcodes[0];
            onDetected(best.rawValue);
          }
        } catch {}
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    async function loopZXing() {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        zxingReader = new BrowserMultiFormatReader();
        const tick = async () => {
          if (stop || !active) return;
          try {
            const result = await zxingReader.decodeOnceFromVideoElement(videoRef.current);
            if (result?.getText) onDetected(result.getText());
          } catch {}
          setTimeout(tick, 150);
        };
        tick();
      } catch (e) {
        setError("QR scanning not supported in this browser.");
      }
    }

    startCamera();
    return () => {
      stop = true;
      zxingReader?.reset?.();
      videoRef.current?.srcObject?.getTracks()?.forEach((t) => t.stop());
    };
  }, [active]);

  // 🎯 QR Detection Handler
  function onDetected(payload) {
    if (questionModal) return; // ✅ Prevent double scan while question is open

    const match = validatePayload(payload);
    if (!match) return;
    const id = match.id;
    if (!progress[id]) {
      const station = STATIONS.find((s) => s.id === id);
      setQuestionModal(station);
    }
  }

  // ✅ Validate scanned payload string
  function validatePayload(payload) {
    const cleaned = payload.replace(/\\:/g, ":").trim(); // handle escaped colons
    return STATIONS.find((s) => s.code.trim() === cleaned.trim()) || null;
  }

  // 🧠 Handle question answers
  function handleAnswer(index) {
    if (index === questionModal.correctIndex) {
      const updated = { ...progress, [questionModal.id]: true };
      setProgress(updated);
      localStorage.setItem(LS_KEY_PROGRESS, JSON.stringify(updated));

      // 🎉 If all complete
      if (Object.values(updated).every(Boolean) && !completeAt) {
        const now = Date.now();
        setCompleteAt(now);
        localStorage.setItem(LS_KEY_COMPLETED, String(now));
        confetti();
      }
      setQuestionModal(null);
    } else {
      alert("❌ Incorrect, try again!");
    }
  }

  function resetProgress() {
    const cleared = {};
    STATIONS.forEach((s) => (cleared[s.id] = false));
    setProgress(cleared);
    setCompleteAt(null);
    localStorage.removeItem(LS_KEY_PROGRESS);
    localStorage.removeItem(LS_KEY_COMPLETED);
  }

  const completionToken = useMemo(() => {
    if (!completeAt) return "";
    const pad = (n) => n.toString().padStart(2, "0");
    const d = new Date(completeAt);
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return `OHQ-${d.getTime().toString(36).toUpperCase()}-${stamp}`;
  }, [completeAt]);

  // 🧭 Draw map connections
  const lines = STATIONS.slice(1).map((s, i) => ({
    x1: STATIONS[i].position.x,
    y1: STATIONS[i].position.y,
    x2: s.position.x,
    y2: s.position.y,
  }));

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-white p-4 flex flex-col items-center">
      <div className="grid grid-cols-3 items-center">
        <img className="w-24 mr-2" src="/ICT-Logo.png" alt="ICT Logo" />
        <h1 className="col-span-2 text-xl font-bold mb-2 text-center">NP Open House Quest</h1>
      </div>

      {/* Camera feed */}
      
      <div className="w-full max-w-md relative">
        {/* 
        <button
          onClick={() => setShowCamera(!showCamera)}
          className="mb-2 text-sm bg-blue-600 rounded px-3 py-1"
        >
          {showCamera ? "Hide Camera" : "Show Camera"}
        </button>
        */}
        <AnimatePresence>
          {showCamera && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full rounded-lg shadow-lg"
              />
              <canvas
                ref={canvasRef}
                className="absolute top-0 left-0 w-full h-full pointer-events-none"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 🗺️ Map */}
      <div className="relative w-full max-w-md aspect-square bg-zinc-800 rounded-xl mt-4 border border-zinc-700">
        <svg className="absolute inset-0 w-full h-full">
          {lines.map((l, i) => (
            <line
              key={i}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="#555"
              strokeWidth="2"
            />
          ))}
        </svg>

        {STATIONS.map((s) => (
          <motion.div
            key={s.id}
            className={`absolute text-center`}
            style={{
              top: s.position.y,
              left: s.position.x,
              transform: "translate(-50%, -50%)",
            }}
          >
            <motion.div
              animate={{
                scale: progress[s.id] ? [1, 1.2, 1] : 1,
                boxShadow: progress[s.id]
                  ? "0 0 20px 4px #22c55e"
                  : "0 0 4px 1px #555",
              }}
              className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${
                progress[s.id] ? "bg-green-500" : "bg-zinc-600"
              }`}
            >
              {progress[s.id] ? "✅" : "📍"}
            </motion.div>
            <p className="text-xs mt-1">{s.name}</p>
          </motion.div>
        ))}
      </div>

      {/* Completion */}
      {allDone && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 bg-green-700 text-white p-4 rounded-lg text-center w-full max-w-md"
        >
          <p className="font-bold">🎉 Quest Complete!</p>
          <p className="text-sm break-all">{completionToken}</p>
        </motion.div>
      )}

      {/* Reset */}
       
      <button
        onClick={resetProgress}
        className="mt-4 bg-red-600 px-4 py-2 rounded-lg"
      >
        Reset Progress
      </button>
      

      {error && <p className="text-red-400 text-sm mt-2">{error}</p>}

      {/* 🧩 Question Modal */}
      <AnimatePresence>
        {questionModal && (
          <motion.div
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-zinc-900 rounded-xl p-6 w-11/12 max-w-sm text-center"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
            >
              <h2 className="text-lg font-bold mb-4">
                {questionModal.name}
              </h2>
              <p className="mb-4">{questionModal.question}</p>
              <div className="space-y-2">
                {questionModal.choices.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i)}
                    className="block w-full bg-blue-600 hover:bg-blue-700 py-2 rounded-lg"
                  >
                    {String.fromCharCode(65 + i)}. {c}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
