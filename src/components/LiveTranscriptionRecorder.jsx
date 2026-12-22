import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { getApiBaseUrl, getAuthToken } from "../lib/api";

function releaseMedia(resources) {
  if (!resources) return;
  if (resources.recorder && resources.recorder.state !== "inactive") {
    resources.recorder.stop();
  }
  resources.processor?.disconnect();
  resources.sources?.forEach((source) => source.disconnect());
  resources.streams?.forEach((stream) =>
    stream.getTracks().forEach((track) => track.stop()),
  );
  resources.context?.close();
  resources.socket?.disconnect();
}

function pcm16At16k(input, sampleRate) {
  const ratio = sampleRate / 16000;
  const outputLength = Math.floor(input.length / ratio);
  const output = new ArrayBuffer(outputLength * 2);
  const view = new DataView(output);
  for (let index = 0; index < outputLength; index += 1) {
    const sample = Math.max(-1, Math.min(1, input[Math.floor(index * ratio)]));
    view.setInt16(index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return output;
}

function LiveTranscriptionRecorder({ meetingId, initialSegments = [], onSegment, onStopped }) {
  const resourcesRef = useRef(null);
  const recordingPartsRef = useRef([]);
  const recordingUrlRef = useRef("");
  const [segments, setSegments] = useState(() => initialSegments);
  const [status, setStatus] = useState("idle");
  const [modelProgress, setModelProgress] = useState(null);
  const [error, setError] = useState("");
  const [recordingUrl, setRecordingUrl] = useState("");

  useEffect(() => () => {
    releaseMedia(resourcesRef.current);
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
  }, []);

  async function startRecording() {
    setError("");
    setModelProgress(null);
    recordingPartsRef.current = [];

    if (!navigator.mediaDevices?.getDisplayMedia || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser does not support screen and audio capture. Try a current version of Chrome or Edge.");
      return;
    }

    const resources = { streams: [], sources: [], processor: null, context: null, socket: null };
    resourcesRef.current = resources;
    setStatus("connecting");

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      resources.streams.push(displayStream);
      const microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      resources.streams.push(microphoneStream);

      const audioTracks = [
        ...displayStream.getAudioTracks(),
        ...microphoneStream.getAudioTracks(),
      ];
      if (!audioTracks.length) {
        throw new Error("No audio track was granted. Share a tab with audio or allow microphone access.");
      }

      const context = new AudioContext();
      resources.context = context;
      await context.resume();
      const processor = context.createScriptProcessor(4096, 1, 1);
      resources.processor = processor;
      const mixedAudio = context.createMediaStreamDestination();

      const sources = audioTracks.map((track) => {
        const stream = new MediaStream([track]);
        const source = context.createMediaStreamSource(stream);
        source.connect(processor);
        source.connect(mixedAudio);
        return source;
      });
      resources.sources = sources;
      processor.connect(context.destination);

      const videoTracks = displayStream.getVideoTracks();
      const recordingStream = new MediaStream([
        ...videoTracks,
        ...mixedAudio.stream.getAudioTracks(),
      ]);
      const recorder = new MediaRecorder(recordingStream);
      recorder.ondataavailable = (event) => {
        if (event.data.size) recordingPartsRef.current.push(event.data);
      };
      recorder.start(1000);
      resources.recorder = recorder;
      resources.streams.push(mixedAudio.stream);

      const token = getAuthToken();
      if (!token) throw new Error("Your session has expired. Sign in again to record.");
      const socketUrl = getApiBaseUrl().replace(/\/api\/?$/, "");
      const socket = io(socketUrl, {
        auth: { token },
        autoConnect: false,
        transports: ["polling", "websocket"],
        timeout: 30000,
      });
      resources.socket = socket;

      socket.on("transcription:loading", ({ status: loadingStatus, progress }) => {
        setModelProgress({
          status: loadingStatus,
          progress: Number.isFinite(progress) ? progress : null,
        });
      });
      socket.on("transcription:final", ({ text }) => {
        const segment = { text, speaker: "Transcript" };
        setSegments((current) => [...current, segment]);
        onSegment?.(segment);
      });
      let rejectReady;
      socket.on("transcription:error", (result) => {
        const serviceError = new Error(result.message || "The transcription service failed.");
        if (rejectReady) {
          rejectReady(serviceError);
        } else {
          setError(serviceError.message);
        }
      });

      const ready = new Promise((resolve, reject) => {
        rejectReady = reject;
        const timeout = window.setTimeout(
          () => reject(new Error("Timed out loading the local speech model. Check the backend connection and logs.")),
          300000,
        );
        socket.once("connect_error", (socketError) => {
          window.clearTimeout(timeout);
          reject(new Error(socketError.message || "Unable to connect to the backend."));
        });
        socket.once("connect", () => {
          socket.emit("meeting:join", meetingId, (result) => {
            if (result?.error) {
              window.clearTimeout(timeout);
              reject(new Error(result.error));
              return;
            }
            socket.emit("transcription:start");
          });
        });
        socket.once("transcription:ready", () => {
          window.clearTimeout(timeout);
          resolve();
        });
        socket.once("transcription:ready", () => {
          rejectReady = null;
        });
      });

      socket.connect();
      await ready;
      rejectReady = null;
      processor.onaudioprocess = (event) => {
        if (socket.connected) {
          socket.emit("transcription:audio", pcm16At16k(
            event.inputBuffer.getChannelData(0),
            context.sampleRate,
          ));
        }
      };
      videoTracks[0]?.addEventListener("ended", stopRecording, { once: true });
      setStatus("recording");
    } catch (startError) {
      releaseMedia(resources);
      resourcesRef.current = null;
      setStatus("idle");
      setError(startError.message || "Unable to start recording.");
    }
  }

  function stopRecording() {
    const resources = resourcesRef.current;
    if (!resources) return;
    setStatus("stopping");
    if (resources.processor) resources.processor.onaudioprocess = null;

    const recorder = resources.recorder;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = async () => {
        const blob = new Blob(recordingPartsRef.current, { type: recorder.mimeType || "video/webm" });
        if (blob.size) {
          if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
          const url = URL.createObjectURL(blob);
          recordingUrlRef.current = url;
          setRecordingUrl(url);
        }
        let hadSegments = false;
        if (resources.socket?.connected) {
          await new Promise((resolve) => {
            resources.socket.timeout(4500).emit("transcription:stop", (timeoutError, result) => {
              if (!timeoutError && result?.saved === false) {
                setError("One or more transcript segments could not be saved.");
              }
              hadSegments = true;
              resolve();
            });
          });
        }
        releaseMedia(resources);
        if (resourcesRef.current === resources) resourcesRef.current = null;
        setStatus("idle");
        if (hadSegments) {
          onStopped?.();
        }
      };
      recorder.stop();
    } else {
      releaseMedia(resources);
      resourcesRef.current = null;
      setStatus("idle");
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold">Live recording &amp; transcript</h3>
      <p className="mt-1 text-sm text-slate-500">
            Share a browser tab/window with audio and allow microphone access. Transcribed automatically in real time.
          </p>
        </div>
        {status === "recording" || status === "stopping" ? (
          <button
            type="button"
            onClick={stopRecording}
            disabled={status === "stopping"}
            className="rounded-md bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {status === "stopping" ? "Saving recording..." : "Stop recording"}
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            disabled={status === "connecting"}
            className="rounded-md bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            {status === "connecting" ? "Connecting..." : "Start recording"}
          </button>
        )}
      </div>

      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {status === "connecting" && (
        <p role="status" className="mt-4 text-sm text-slate-600">
          {modelProgress?.progress === null || !modelProgress
            ? "Connecting and loading the local Whisper model. The first download may take several minutes."
            : `Loading the local Whisper model (${Math.round(modelProgress.progress)}%).`}
        </p>
      )}
      {status === "recording" && (
        <p role="status" className="mt-4 text-sm font-semibold text-red-700">● Recording and transcribing</p>
      )}
      {segments.length > 0 && (
        <ol className="mt-4 max-h-64 space-y-3 overflow-y-auto border-t border-slate-100 pt-4">
          {segments.map((segment, index) => (
            <li key={`${index}-${segment.text}`} className="text-sm leading-6 text-slate-700">
              <span className="mr-2 font-semibold text-slate-900">{segment.speaker || "Transcript"}:</span>
              {segment.text}
            </li>
          ))}
        </ol>
      )}
      {recordingUrl && (
        <a
          href={recordingUrl}
          download="meetmind-recording.webm"
          className="mt-4 inline-flex text-sm font-semibold text-blue-700 underline"
        >
          Download browser recording
        </a>
      )}
      <p className="mt-4 text-xs leading-5 text-slate-500">
        The transcript is saved to this meeting. The video stays in your browser and is only available to download after recording.
      </p>
    </section>
  );
}

export default LiveTranscriptionRecorder;
