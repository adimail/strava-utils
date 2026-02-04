import { CheckIcon, UploadIcon } from "@/components/icons";
import { Spinner } from "@/components/ui";
import { useRef, useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface FilePickerProps {
  register: UseFormRegisterReturn;
  multiple?: boolean;
  accept?: string;
  loading?: boolean;
  progress?: number;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

export function FilePicker({
  register,
  multiple,
  accept,
  loading,
  progress,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>("");

  return (
    <div className="relative group">
      <input
        type="file"
        multiple={multiple}
        accept={accept}
        className="hidden"
        {...register}
        ref={(e) => {
          register.ref(e);
          inputRef.current = e;
        }}
        onChange={(e) => {
          register.onChange(e);
          const files = e.target.files;
          if (files?.length) {
            setFileName(
              files.length > 1 ? `${files.length} files selected` : files[0].name,
            );
          }
        }}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className="w-full h-24 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center gap-2 hover:bg-white/5 hover:border-brand/40 transition-all group-disabled:opacity-50"
        aria-label={fileName ? `Change file: ${fileName}` : "Choose file"}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-2">
            <Spinner size="md" className="text-brand" />
            <span className="text-xs font-bold text-brand">{progress}%</span>
          </div>
        ) : fileName ? (
          <div className="flex items-center gap-2 text-brand">
            <CheckIcon size={16} />
            <span className="text-sm font-medium">{fileName}</span>
          </div>
        ) : (
          <>
            <UploadIcon className="text-white/20 group-hover:text-brand transition-colors" />
            <span className="text-xs font-bold text-white/40 group-hover:text-white transition-colors">
              Click to browse files
            </span>
          </>
        )}
      </button>
      {loading && (
        <div
          className="absolute bottom-0 left-0 h-1 bg-brand transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      )}
    </div>
  );
}