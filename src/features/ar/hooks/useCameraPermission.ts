import { useCallback, useEffect, useRef, useState } from "react";

export type CameraErrorKind =
  | "denied"
  | "missing"
  | "busy"
  | "unsupported"
  | "insecure"
  | "rear"
  | "initialization";

type CameraFailure = { kind: CameraErrorKind; message: string };
export type CameraDirection = "environment" | "unknown";

function errorName(error: unknown): string {
  return error instanceof Error || error instanceof DOMException ? error.name : "";
}

function classifyCameraError(error: unknown): CameraFailure {
  switch (errorName(error)) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return {
        kind: "denied",
        message:
          "Enable camera access in your browser settings so Third Wave Lens can scan your café table."
      };
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        kind: "missing",
        message:
          "No suitable camera was found on this device. Open Third Wave Lens on a smartphone with a rear camera."
      };
    case "NotReadableError":
    case "TrackStartError":
      return {
        kind: "busy",
        message:
          "Your camera appears to be in use by another app. Close other camera apps and try again."
      };
    case "RearCameraError":
    case "OverconstrainedError":
      return {
        kind: "rear",
        message:
          "Third Wave Lens requires a rear camera to view your table. Try a device with an available rear camera."
      };
    default:
      return {
        kind: "initialization",
        message: "We couldn’t open your camera. Please try again."
      };
  }
}

const canRelax = (error: unknown): boolean =>
  ["NotFoundError", "DevicesNotFoundError", "OverconstrainedError"].includes(
    errorName(error)
  );

const stopTracks = (stream: MediaStream): void => {
  stream.getTracks().forEach((track) => track.stop());
};

/**
 * Single preflight camera permission hook. Must call stop() synchronously
 * before XR8 acquires its own rear camera stream.
 */
export function useCameraPermission() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [direction, setDirection] = useState<CameraDirection>("unknown");
  const [requesting, setRequesting] = useState(false);
  const [failure, setFailure] = useState<CameraFailure | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const mounted = useRef(false);
  const pending = useRef(false);

  const setError = useCallback(
    (message: string | null, kind: CameraErrorKind = "initialization") => {
      setFailure(message ? { kind, message } : null);
    },
    []
  );

  const stop = useCallback(() => {
    generation.current += 1;
    pending.current = false;
    if (streamRef.current) {
      stopTracks(streamRef.current);
      streamRef.current = null;
    }
    if (mounted.current) {
      setStream(null);
      setRequesting(false);
      setDirection("unknown");
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    window.addEventListener("pagehide", stop);
    return () => {
      mounted.current = false;
      stop();
      window.removeEventListener("pagehide", stop);
    };
  }, [stop]);

  const request = useCallback(async (): Promise<MediaStream | null> => {
    if (pending.current || streamRef.current || !mounted.current) return null;
    setFailure(null);

    if (!window.isSecureContext) {
      setFailure({
        kind: "insecure",
        message:
          "Camera access requires a secure HTTPS connection. Open Third Wave Lens over HTTPS."
      });
      return null;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setFailure({
        kind: "unsupported",
        message:
          "This browser does not support camera access. Open Third Wave Lens in Safari on iOS or Chrome on Android."
      });
      return null;
    }

    const reqGen = ++generation.current;
    const isActive = () => mounted.current && reqGen === generation.current;
    pending.current = true;
    setRequesting(true);

    let candidate: MediaStream | null = null;
    try {
      const attempts: MediaTrackConstraints[] = [
        { facingMode: { ideal: "environment" } },
        { facingMode: { exact: "environment" } }
      ];
      let mode: CameraDirection = "unknown";

      for (let i = 0; i <= attempts.length; i += 1) {
        if (!isActive()) return null;
        const video = i === attempts.length ? true : attempts[i];
        try {
          candidate = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video
          });
        } catch (cause) {
          if (!isActive()) return null;
          if (canRelax(cause) && i < attempts.length) {
            if (i === 0) i = attempts.length - 1;
            continue;
          }
          throw cause;
        }

        if (!isActive()) {
          stopTracks(candidate);
          return null;
        }

        const liveTrack = candidate
          .getVideoTracks()
          .find((t) => t.readyState === "live");
        if (!liveTrack) {
          stopTracks(candidate);
          candidate = null;
          throw new Error("No live video track");
        }

        const facing =
          typeof liveTrack.getSettings === "function"
            ? liveTrack.getSettings().facingMode
            : undefined;

        if (facing && facing !== "environment") {
          stopTracks(candidate);
          candidate = null;
          if (i < attempts.length) continue;
          throw new DOMException("Rear camera required", "RearCameraError");
        }

        mode = facing === "environment" ? "environment" : "unknown";
        break;
      }

      if (!candidate) throw new Error("No usable camera");
      streamRef.current = candidate;
      setDirection(mode);
      setStream(candidate);
      return candidate;
    } catch (cause) {
      if (candidate) stopTracks(candidate);
      if (isActive()) setFailure(classifyCameraError(cause));
      return null;
    } finally {
      if (isActive()) {
        pending.current = false;
        setRequesting(false);
      }
    }
  }, []);

  return {
    stream,
    direction,
    requesting,
    error: failure?.message ?? null,
    errorKind: failure?.kind ?? null,
    request,
    stop,
    setError
  };
}
