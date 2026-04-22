"use client";
import { useState, useRef, useCallback } from "react";
import { Camera, Trash2, User } from "lucide-react";

interface Props {
  photoBase64: string;
  onChange: (base64: string) => void;
}

const TARGET_SIZE = 200;

function cropAndResize(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = TARGET_SIZE;
        canvas.height = TARGET_SIZE;
        const ctx = canvas.getContext("2d")!;
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, TARGET_SIZE, TARGET_SIZE);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function PhotoUpload({ photoBase64, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback(
    async (file: File) => {
      setError("");
      if (!file.type.startsWith("image/")) {
        setError("Please upload an image file (JPG, PNG, WebP)");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("Image must be under 5MB");
        return;
      }
      try {
        const base64 = await cropAndResize(file);
        onChange(base64);
      } catch {
        setError("Failed to process image. Please try another file.");
      }
    },
    [onChange]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  return (
    <div className="space-y-2">
      <label className="label-base">
        Profile Photo{" "}
        <span className="text-slate-400 font-normal">(optional)</span>
      </label>

      <div className="flex items-center gap-4">
        {/* Preview circle */}
        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-600 bg-slate-100 dark:bg-slate-700 shrink-0 flex items-center justify-center">
          {photoBase64 ? (
            <img
              src={photoBase64}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-8 h-8 text-slate-400" />
          )}
        </div>

        {/* Upload area */}
        <div className="flex-1">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
              dragging
                ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/20"
                : "border-slate-200 dark:border-slate-600 hover:border-indigo-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
            }`}
          >
            <Camera className="w-5 h-5 text-slate-400 mx-auto mb-1" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dragging ? "Drop to upload" : "Click or drag photo here"}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              JPG, PNG, WebP · Auto-cropped to square
            </p>
          </div>

          {photoBase64 && (
            <button
              onClick={() => onChange("")}
              className="btn-danger mt-1.5 text-xs gap-1"
            >
              <Trash2 className="w-3 h-3" /> Remove photo
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <p className="text-[10px] text-slate-400 dark:text-slate-500">
        Photos are optional and not recommended for US/UK applications. Supported
        in European &amp; Asian markets.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
