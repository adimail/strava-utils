import { useCallback, useState } from "react";

interface UploadState {
  progress: number;
  isUploading: boolean;
  isError: boolean;
  isSuccess: boolean;
}

export function useFileUpload() {
  const [state, setState] = useState<UploadState>({
    progress: 0,
    isUploading: false,
    isError: false,
    isSuccess: false,
  });

  const upload = async (file: File | File[]) => {
    setState({
      progress: 0,
      isUploading: true,
      isError: false,
      isSuccess: false,
    });

    return new Promise<boolean>((resolve) => {
      let currentProgress = 0;
      const interval = setInterval(() => {
        currentProgress += Math.random() * 30;
        if (currentProgress >= 100) {
          currentProgress = 100;
          clearInterval(interval);
          setState({
            progress: 100,
            isUploading: false,
            isError: false,
            isSuccess: true,
          });
          resolve(true);
        } else {
          setState((prev) => ({
            ...prev,
            progress: Math.floor(currentProgress),
          }));
        }
      }, 400);
    });
  };

  const reset = useCallback(() => {
    setState({
      progress: 0,
      isUploading: false,
      isError: false,
      isSuccess: false,
    });
  }, []);

  return { ...state, upload, reset };
}