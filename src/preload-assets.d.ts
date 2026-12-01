declare module 'virtual:preload-assets' {
  export const critical: string[];
  export const background: string[];
}

interface Window {
  __FCO_STANDALONE__?: boolean;
  // Chế độ khung toàn màn hình (index.html): trang ngoài chứa iframe game; __FCO_UNMOUNT gỡ game đã dựng ở trang ngoài.
  __FCO_FRAME_HOST?: boolean;
  __FCO_UNMOUNT?: () => void;
}
