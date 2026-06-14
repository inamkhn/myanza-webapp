"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { IoClose } from "react-icons/io5";
import { CiEdit } from "react-icons/ci";
import { FaPen, FaRegCircle, FaRegSmile } from "react-icons/fa";
import { MdTextFields, MdRotate90DegreesCcw, MdCropSquare } from "react-icons/md";
import { RiArrowGoBackLine } from "react-icons/ri";

/** Common emojis for the image editor (single glyphs work reliably in Fabric text). */
const EDITOR_EMOJIS = [
  "😀",
  "😂",
  "🥰",
  "😍",
  "😎",
  "🤩",
  "😇",
  "🥳",
  "😭",
  "😤",
  "🤔",
  "👍",
  "👏",
  "🙏",
  "💪",
  "🔥",
  "✨",
  "💯",
  "❤️",
  "🧡",
  "💙",
  "🎉",
  "🎂",
  "☀️",
  "🌈",
  "⭐",
  "📸",
  "✅",
  "❌",
  "⚡",
] as const;

type ImageItem = {
  url: string;
  file?: File;
};

interface ImageUploaderProps {
  images: ImageItem[];
  onUpload: (file: File) => void;
  onRemove: (index: number) => void; // ✅ remove callback
  onEdit?: (index: number, file: File, previewUrl: string) => void;
  from?: string;
  /** When set, inline “Add photos” tile shows until this many images (default 5). */
  maxImages?: number;
}

export default function ImageUploader({
  images,
  onUpload,
  onRemove,
  onEdit,
  from,
  maxImages = 5,
}: ImageUploaderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [editorIndex, setEditorIndex] = useState<number | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [brushColor, setBrushColor] = useState("#ffffff");
  const [cropMode, setCropMode] = useState(false);
  const [showTopDone, setShowTopDone] = useState(false);
  const [isTextToolActive, setIsTextToolActive] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [circleToolActive, setCircleToolActive] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [emojiPopoverTop, setEmojiPopoverTop] = useState<number | null>(null);
  const emojiAnchorRef = useRef<HTMLButtonElement | null>(null);
  const editorCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricCanvasRef = useRef<any>(null);
  const backgroundObjectRef = useRef<any>(null);
  const cropRectRef = useRef<any>(null);
  const dragRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    pointerId: number | null;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, pointerId: null });
  const editorImage = editorIndex != null ? images[editorIndex] : null;

  const closeEditor = () => {
    setEditorIndex(null);
    setDrawMode(false);
    setCropMode(false);
    setShowTopDone(false);
    setIsTextToolActive(false);
    setEmojiPickerOpen(false);
    setCircleToolActive(false);
    setEmojiPopoverTop(null);
    setEditorDirty(false);
    setShowDiscardConfirm(false);
  };

  /** Close editor or prompt if there are unsaved edits (draw, stickers, crop, etc.). */
  const requestCloseEditor = () => {
    if (!editorDirty) {
      closeEditor();
      return;
    }
    setShowDiscardConfirm(true);
  };

  const cancelDiscardDialog = () => {
    setShowDiscardConfirm(false);
  };

  useLayoutEffect(() => {
    if (!emojiPickerOpen) {
      setEmojiPopoverTop(null);
      return;
    }
    const updatePosition = () => {
      const el = emojiAnchorRef.current;
      if (!el) return;
      setEmojiPopoverTop(el.getBoundingClientRect().bottom + 8);
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [emojiPickerOpen]);

  const updateDrawMode = (enabled: boolean) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    if (
      enabled &&
      !canvas.freeDrawingBrush &&
      canvas.__toolkit?.PencilBrushCtor
    ) {
      canvas.freeDrawingBrush = new canvas.__toolkit.PencilBrushCtor(canvas);
    }
    canvas.isDrawingMode = enabled;
    canvas.selection = !enabled;
    if (enabled) {
      const brush = canvas.freeDrawingBrush;
      if (brush) {
        brush.color = brushColor;
        brush.width = 6;
      }
      setIsTextToolActive(false);
      setCircleToolActive(false);
    }
    setDrawMode(enabled);
  };

  const clearCropOverlay = () => {
    const canvas = fabricCanvasRef.current;
    const cropRect = cropRectRef.current;
    if (!canvas || !cropRect) return;
    canvas.remove(cropRect);
    cropRectRef.current = null;
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  };

  const getRenderedImageBounds = () => {
    const bg = backgroundObjectRef.current;
    if (!bg) return null;
    const rect = bg.getBoundingRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
    };
  };

  const setCropModeEnabled = (enabled: boolean) => {
    const canvas = fabricCanvasRef.current;
    const bg = backgroundObjectRef.current;
    if (!canvas) return;

    if (!enabled) {
      clearCropOverlay();
      setCropMode(false);
      return;
    }

    const RectCtor = canvas.__toolkit?.RectCtor;
    if (!RectCtor || !bg) return;

    updateDrawMode(false);
    clearCropOverlay();
    setIsTextToolActive(false);
    setCircleToolActive(false);

    const bounds = getRenderedImageBounds();
    if (!bounds || !bounds.width || !bounds.height) return;

    // Start crop to exactly cover the visible image area.
    const cropW = bounds.width;
    const cropH = bounds.height;
    const cropRect = new RectCtor({
      left: bounds.left,
      top: bounds.top,
      width: cropW,
      height: cropH,
      originX: "left",
      originY: "top",
      fill: "rgba(255,255,255,0.08)",
      stroke: "#ffffff",
      strokeWidth: 2,
      strokeDashArray: [8, 6],
      hasRotatingPoint: false,
      lockRotation: true,
      lockScalingFlip: true,
      transparentCorners: false,
      cornerColor: "#3F51B5",
      cornerStrokeColor: "#ffffff",
      borderColor: "#ffffff",
      cornerSize: 12,
    });

    cropRect.setControlsVisibility({
      mtr: false,
    });

    canvas.add(cropRect);
    canvas.setActiveObject(cropRect);
    cropRect.setCoords();
    cropRectRef.current = cropRect;
    setCropMode(true);
    setShowTopDone(true);
    setEditorDirty(true);
    canvas.requestRenderAll();
  };

  const applyCropSelectionToCanvas = () => {
    const canvas = fabricCanvasRef.current;
    const bg = backgroundObjectRef.current;
    const cropRect = cropRectRef.current;
    if (!canvas || !bg || !cropRect) return false;

    const imageBounds = getRenderedImageBounds();
    if (!imageBounds || imageBounds.width <= 0 || imageBounds.height <= 0) {
      return false;
    }

    const cropLeft = cropRect.left ?? imageBounds.left;
    const cropTop = cropRect.top ?? imageBounds.top;
    const cropW = cropRect.getScaledWidth();
    const cropH = cropRect.getScaledHeight();
    if (cropW <= 0 || cropH <= 0) return false;

    const rx = Math.min(
      1,
      Math.max(0, (cropLeft - imageBounds.left) / imageBounds.width),
    );
    const ry = Math.min(
      1,
      Math.max(0, (cropTop - imageBounds.top) / imageBounds.height),
    );
    const rw = Math.min(1, Math.max(0.001, cropW / imageBounds.width));
    const rh = Math.min(1, Math.max(0.001, cropH / imageBounds.height));

    const sourceEl = bg.getElement?.() as HTMLImageElement | undefined;
    const naturalW = sourceEl?.naturalWidth || sourceEl?.width || 1;
    const naturalH = sourceEl?.naturalHeight || sourceEl?.height || 1;
    const baseCropX = bg.cropX ?? 0;
    const baseCropY = bg.cropY ?? 0;
    const baseCropW = bg.width ?? naturalW;
    const baseCropH = bg.height ?? naturalH;

    const nextCropX = baseCropX + baseCropW * rx;
    const nextCropY = baseCropY + baseCropH * ry;
    const nextCropW = Math.max(1, baseCropW * rw);
    const nextCropH = Math.max(1, baseCropH * rh);
    const canvasW = canvas.getWidth();
    const canvasH = canvas.getHeight();
    const fitScale = Math.min(canvasW / nextCropW, canvasH / nextCropH);
    const safeScale = Number.isFinite(fitScale) && fitScale > 0 ? fitScale : 1;
    const fittedW = nextCropW * safeScale;
    const fittedH = nextCropH * safeScale;

    bg.set({
      cropX: nextCropX,
      cropY: nextCropY,
      width: nextCropW,
      height: nextCropH,
      originX: "left",
      originY: "top",
      angle: 0,
      // Keep uniform scale to avoid aspect-ratio distortion after crop.
      left: (canvasW - fittedW) / 2,
      top: (canvasH - fittedH) / 2,
      scaleX: safeScale,
      scaleY: safeScale,
    });
    bg.setCoords();

    canvas.requestRenderAll();
    setEditorDirty(true);
    return true;
  };

  const finishTopEditStep = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas) {
      if (cropRectRef.current) {
        applyCropSelectionToCanvas();
      }
      updateDrawMode(false);
      setCropModeEnabled(false);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    }
    setShowTopDone(false);
    setIsTextToolActive(false);
  };

  const handleColorChange = (value: string) => {
    setBrushColor(value);
    const canvas = fabricCanvasRef.current;
    const active = canvas?.getActiveObject?.();
    const type = active?.type;
    if (type === "textbox" || type === "i-text" || type === "text") {
      active.set("fill", value);
      canvas.requestRenderAll();
      setIsTextToolActive(true);
    } else if (type === "Circle" || type === "circle") {
      active.set("stroke", value);
      canvas.requestRenderAll();
      setCircleToolActive(true);
    }
  };

  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !canvas.freeDrawingBrush) return;
    canvas.freeDrawingBrush.color = brushColor;
    canvas.requestRenderAll();
  }, [brushColor]);

  useEffect(() => {
    if (editorIndex == null || !editorImage || !editorCanvasElRef.current) return;
    let cancelled = false;

    const setupEditor = async () => {
      const fabricModule: any = await import("fabric");
      if (cancelled) return;

      const CanvasCtor = fabricModule.Canvas ?? fabricModule.default?.Canvas;
      const FabricImageCtor =
        fabricModule.FabricImage ??
        fabricModule.Image ??
        fabricModule.default?.FabricImage ??
        fabricModule.default?.Image;
      const TextboxCtor = fabricModule.Textbox ?? fabricModule.default?.Textbox;
      const RectCtor = fabricModule.Rect ?? fabricModule.default?.Rect;
      const CircleCtor = fabricModule.Circle ?? fabricModule.default?.Circle;
      const PencilBrushCtor =
        fabricModule.PencilBrush ?? fabricModule.default?.PencilBrush;

      const wrapper = editorCanvasElRef.current?.parentElement;
      if (!CanvasCtor || !FabricImageCtor || !wrapper || !editorCanvasElRef.current) {
        return;
      }

      const htmlImg = new window.Image();
      htmlImg.crossOrigin = "anonymous";
      htmlImg.src = editorImage.url;
      await new Promise<void>((resolve, reject) => {
        htmlImg.onload = () => resolve();
        htmlImg.onerror = () => reject(new Error("Failed to load image for editor"));
      });
      if (cancelled) return;

      const imgW = htmlImg.naturalWidth || htmlImg.width || 1;
      const imgH = htmlImg.naturalHeight || htmlImg.height || 1;
      const bounds = wrapper.getBoundingClientRect();

      const canvas = new CanvasCtor(editorCanvasElRef.current, {
        width: Math.max(320, Math.floor(bounds.width)),
        height: Math.max(280, Math.floor(bounds.height)),
        backgroundColor: "#0f172a",
        preserveObjectStacking: true,
      });
      fabricCanvasRef.current = canvas;

      const bg = new FabricImageCtor(htmlImg, {
        selectable: false,
        evented: false,
      });
      backgroundObjectRef.current = bg;

      const canvasW = canvas.getWidth();
      const canvasH = canvas.getHeight();
      const scale = Math.min(canvasW / imgW, canvasH / imgH);
      bg.set({
        left: (canvasW - imgW * scale) / 2,
        top: (canvasH - imgH * scale) / 2,
        scaleX: scale,
        scaleY: scale,
        originX: "left",
        originY: "top",
      });
      canvas.add(bg);
      canvas.sendObjectToBack(bg);
      canvas.requestRenderAll();

      // Attach tool helpers to canvas instance for lightweight state.
      (canvas as any).__toolkit = {
        TextboxCtor,
        RectCtor,
        CircleCtor,
        FabricImageCtor,
        PencilBrushCtor,
      };

      const updateTextSelectionState = (target?: any) => {
        const active = target ?? canvas.getActiveObject();
        const type = active?.type;
        setIsTextToolActive(
          type === "textbox" || type === "i-text" || type === "text",
        );
      };

      const clampCropRect = (target: any) => {
        if (!target || target !== cropRectRef.current) return;
        const minSize = 60;
        const bounds = getRenderedImageBounds();
        if (!bounds) return;
        if ((target.scaleX ?? 1) * (target.width ?? 0) < minSize) {
          target.scaleX = minSize / (target.width ?? minSize);
        }
        if ((target.scaleY ?? 1) * (target.height ?? 0) < minSize) {
          target.scaleY = minSize / (target.height ?? minSize);
        }
        const w = target.getScaledWidth();
        const h = target.getScaledHeight();
        const maxW = Math.max(minSize, bounds.width);
        const maxH = Math.max(minSize, bounds.height);
        if (w > maxW) {
          target.scaleX = maxW / (target.width ?? maxW);
        }
        if (h > maxH) {
          target.scaleY = maxH / (target.height ?? maxH);
        }
        const nextW = target.getScaledWidth();
        const nextH = target.getScaledHeight();
        if ((target.left ?? 0) < bounds.left) target.left = bounds.left;
        if ((target.top ?? 0) < bounds.top) target.top = bounds.top;
        if ((target.left ?? 0) + nextW > bounds.right) {
          target.left = bounds.right - nextW;
        }
        if ((target.top ?? 0) + nextH > bounds.bottom) {
          target.top = bounds.bottom - nextH;
        }
        target.setCoords();
      };

      canvas.on("object:moving", (e: any) => {
        clampCropRect(e?.target);
      });
      canvas.on("object:scaling", (e: any) => {
        clampCropRect(e?.target);
      });
      canvas.on("selection:created", (e: any) => {
        updateTextSelectionState(e?.selected?.[0]);
      });
      canvas.on("selection:updated", (e: any) => {
        updateTextSelectionState(e?.selected?.[0]);
      });
      canvas.on("selection:cleared", () => {
        setIsTextToolActive(false);
      });

      const markDirty = () => setEditorDirty(true);
      canvas.on("path:created", markDirty);
      canvas.on("object:modified", markDirty);

      updateDrawMode(false);
      setCropMode(false);
    };

    setupEditor().catch(() => {
      closeEditor();
    });

    return () => {
      cancelled = true;
      if (fabricCanvasRef.current) {
        try {
          fabricCanvasRef.current.dispose();
        } catch {
          // ignore
        }
      }
      fabricCanvasRef.current = null;
      backgroundObjectRef.current = null;
      cropRectRef.current = null;
      setIsTextToolActive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorIndex, editorImage?.url]);

  const addText = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const TextboxCtor = canvas.__toolkit?.TextboxCtor;
    if (!TextboxCtor) return;
    setCropModeEnabled(false);
    updateDrawMode(false);
    const text = new TextboxCtor("Text", {
      left: canvas.getWidth() / 2 - 40,
      top: canvas.getHeight() / 2 - 14,
      fontSize: 28,
      fill: brushColor,
      fontWeight: 700,
      editable: true,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    setIsTextToolActive(true);
    setCircleToolActive(false);
    setShowTopDone(true);
    setEditorDirty(true);
    canvas.requestRenderAll();
  };

  const addEmoji = (emoji: string) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const TextboxCtor = canvas.__toolkit?.TextboxCtor;
    if (!TextboxCtor) return;
    setCropModeEnabled(false);
    updateDrawMode(false);
    const size = 56;
    const text = new TextboxCtor(emoji, {
      left: canvas.getWidth() / 2 - size / 2,
      top: canvas.getHeight() / 2 - size / 2,
      fontSize: size,
      fill: brushColor,
      fontWeight: 400,
      fontFamily:
        '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif',
      editable: true,
      width: size + 8,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    setIsTextToolActive(true);
    setCircleToolActive(false);
    setShowTopDone(true);
    setEmojiPickerOpen(false);
    setEditorDirty(true);
    canvas.requestRenderAll();
  };

  const addCircle = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const CircleCtor = canvas.__toolkit?.CircleCtor;
    if (!CircleCtor) return;
    setCropModeEnabled(false);
    updateDrawMode(false);
    const circle = new CircleCtor({
      left: canvas.getWidth() / 2 - 45,
      top: canvas.getHeight() / 2 - 45,
      radius: 45,
      fill: "transparent",
      stroke: brushColor,
      strokeWidth: 4,
    });
    canvas.add(circle);
    canvas.setActiveObject(circle);
    setIsTextToolActive(false);
    setCircleToolActive(true);
    setShowTopDone(true);
    setEditorDirty(true);
    canvas.requestRenderAll();
  };

  const undoLast = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const bg = backgroundObjectRef.current;
    const cropRect = cropRectRef.current;
    const objects = canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      if (objects[i] !== bg && objects[i] !== cropRect) {
        canvas.remove(objects[i]);
        canvas.discardActiveObject();
        setShowTopDone(true);
        canvas.requestRenderAll();
        return;
      }
    }
  };

  const rotateImage = () => {
    const canvas = fabricCanvasRef.current;
    const bg = backgroundObjectRef.current;
    if (!canvas || !bg) return;
    setCropModeEnabled(false);
    updateDrawMode(false);
    const nextAngle = ((bg.angle ?? 0) + 90) % 360;
    bg.rotate(nextAngle);
    setCircleToolActive(false);
    setShowTopDone(true);
    setEditorDirty(true);
    canvas.requestRenderAll();
  };

  const handleDoneEditing = async () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || editorIndex == null || !editorImage) {
      closeEditor();
      return;
    }
    try {
      updateDrawMode(false);
      const cropRect = cropRectRef.current;
      let exportArea:
        | {
            left: number;
            top: number;
            width: number;
            height: number;
          }
        | null = null;

      if (cropRect) {
        const canvasW = canvas.getWidth();
        const canvasH = canvas.getHeight();
        const rawLeft = cropRect.left ?? 0;
        const rawTop = cropRect.top ?? 0;
        const rawRight = rawLeft + cropRect.getScaledWidth();
        const rawBottom = rawTop + cropRect.getScaledHeight();
        const clampedLeft = Math.max(0, rawLeft);
        const clampedTop = Math.max(0, rawTop);
        const clampedRight = Math.min(canvasW, rawRight);
        const clampedBottom = Math.min(canvasH, rawBottom);
        exportArea = {
          left: clampedLeft,
          top: clampedTop,
          width: Math.max(1, clampedRight - clampedLeft),
          height: Math.max(1, clampedBottom - clampedTop),
        };
        canvas.remove(cropRect);
        cropRectRef.current = null;
      }

      // Always export only the actual image region so editor background
      // (dark side areas) never leaks into the saved image.
      if (!exportArea) {
        const bg = backgroundObjectRef.current;
        if (bg?.setCoords) {
          bg.setCoords();
        }
        const imageBounds = getRenderedImageBounds();
        if (imageBounds) {
          const canvasW = canvas.getWidth();
          const canvasH = canvas.getHeight();
          const clampedLeft = Math.max(0, imageBounds.left);
          const clampedTop = Math.max(0, imageBounds.top);
          const clampedRight = Math.min(canvasW, imageBounds.right);
          const clampedBottom = Math.min(canvasH, imageBounds.bottom);
          exportArea = {
            left: clampedLeft,
            top: clampedTop,
            width: Math.max(1, clampedRight - clampedLeft),
            height: Math.max(1, clampedBottom - clampedTop),
          };
        }
      }

      const dataUrl = canvas.toDataURL({
        format: "png",
        quality: 1,
        enableRetinaScaling: true,
        ...(exportArea ?? {}),
      });
      const blob = await (await fetch(dataUrl)).blob();
      const baseName = editorImage.file?.name?.replace(/\.[^.]+$/, "") ?? "edited-image";
      const editedFile = new File([blob], `${baseName}-edited.png`, {
        type: "image/png",
      });
      const previewUrl = URL.createObjectURL(editedFile);
      onEdit?.(editorIndex, editedFile, previewUrl);
      setCropModeEnabled(false);
      setShowTopDone(false);
      closeEditor();
    } catch {
      closeEditor();
    }
  };

  // Scroll handler
  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  };

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const scrollAmount = 260;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  // Check scroll position on mount and when images change
  useEffect(() => {
    checkScroll();
    // Small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      checkScroll();
    }, 100);
    return () => clearTimeout(timer);
  }, [images.length]);

  // Auto scroll to end when new image added
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({
      left: scrollRef.current.scrollWidth,
      behavior: "smooth",
    });
    // Check scroll after scrolling
    setTimeout(() => {
      checkScroll();
    }, 300);
  }, [images.length]);

  /** Inline “Add photos” tile; scroll-to-end on new image keeps add slot in view. */
  const showInlineUpload = images.length < maxImages;

  return (
    <div className={`relative w-full overflow-visible`}>
      {/* Click-to-scroll zones (no arrow icons) */}
      {canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll left"
          onClick={(e) => {
            e.stopPropagation();
            scroll("left");
          }}
          className="absolute inset-y-0 left-0 w-6 z-20 bg-gradient-to-r from-white/35 to-transparent"
        />
      )}
      {canScrollRight && (
        <button
          type="button"
          aria-label="Scroll right"
          onClick={(e) => {
            e.stopPropagation();
            scroll("right");
          }}
          className="absolute inset-y-0 right-0 w-6 z-20 bg-gradient-to-l from-white/35 to-transparent"
        />
      )}

      {/* Scrollable Container */}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        onPointerDown={(e) => {
          const el = scrollRef.current;
          if (!el) return;
          if (e.pointerType === "mouse" && e.button !== 0) return;
          // Don't start drag-scroll when interacting with controls (upload label/input, remove button, etc.)
          const target = e.target as HTMLElement | null;
          if (target?.closest("button, a, input, label, textarea, select")) return;
          dragRef.current.isDown = true;
          dragRef.current.startX = e.clientX;
          dragRef.current.startScrollLeft = el.scrollLeft;
          dragRef.current.pointerId = e.pointerId;
          setIsDragging(true);

          // During drag, disable smooth scrolling so it tracks the pointer.
          (el.style as any).scrollBehavior = "auto";
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          const el = scrollRef.current;
          if (!el) return;
          if (!dragRef.current.isDown) return;
          e.preventDefault();
          const dx = e.clientX - dragRef.current.startX;
          el.scrollLeft = dragRef.current.startScrollLeft - dx;
        }}
        onPointerUp={(e) => {
          const el = scrollRef.current;
          dragRef.current.isDown = false;
          dragRef.current.pointerId = null;
          setIsDragging(false);
          if (el) (el.style as any).scrollBehavior = "";
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={(e) => {
          const el = scrollRef.current;
          dragRef.current.isDown = false;
          dragRef.current.pointerId = null;
          setIsDragging(false);
          if (el) (el.style as any).scrollBehavior = "";
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        style={{ touchAction: "pan-y" }}
        className={`flex gap-2 overflow-x-auto no-scrollbar scroll-smooth rounded-lg scrollbar-hidden mt-2 ${isDragging ? "cursor-grabbing" : "cursor-grab"
          } select-none ${from ? "" : "px-2"} `}
      >
        {/* Show images */}
        {images.map((img, index) => {
          const url = img?.url || ""; // fallback if undefined
          const isLocal = url.startsWith("data:") || url.startsWith("blob:");

          return (
            <div
              key={index}
              className="relative flex-shrink-0 w-[250px] h-[250px] rounded-lg overflow-hidden"
            >
              {url ? (
                isLocal ? (
                  <img
                    src={url}
                    alt={`Uploaded ${index + 1}`}
                    draggable={false}
                    className="object-cover w-full h-full pointer-events-none"
                  />
                ) : (
                  <Image
                    src={url}
                    alt={`Uploaded ${index + 1}`}
                    fill
                    className="object-cover pointer-events-none"
                    unoptimized
                  />
                )
              ) : (
                <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-500">
                  No image
                </div>
              )}
              {/* Edit: only for newly uploaded images (have a File); existing post media is read-only in the editor */}
              {img.file ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditorIndex(index);
                    setDrawMode(false);
                    setCropMode(false);
                    setShowTopDone(false);
                  }}
                  className="absolute cursor-pointer right-8 top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#3F51B5] shadow-md transition hover:bg-gray-50"
                  aria-label="Edit photo"
                >
                  <CiEdit size={18} className="" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(index);
                }}
                className="absolute right-1 cursor-pointer top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#3F51B5] shadow-md transition hover:bg-gray-50"
                aria-label="Remove photo"
              >
                <IoClose size={18} />
              </button>

              {/* Add button */}
            </div>
          );
        })}

        {/* image upload slot */}
        {showInlineUpload && (
          <label className="flex-shrink-0 w-[250px] h-[250px] border border-gray-200 bg-white flex flex-col items-center justify-center rounded-xl cursor-pointer">
            <div className="flex flex-col items-center gap-3">
              <div className="w-[38px] h-[38px] rounded-full bg-[#3F51B5] flex items-center justify-center text-white shadow-sm">
                <span className="text-[24px] font-medium leading-none">+</span>
              </div>
              <div className="flex flex-col text-center">
                <span className="text-[#8E8E8E] text-[15px] font-medium tracking-wide">
                  Add photos
                </span>
                <span className="text-[#A2A2A2] text-[12px]">
                  or drag and drop
                </span>
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) {
                  Array.from(e.target.files).forEach((file) => onUpload(file));
                }
              }}
            />
          </label>
        )}
      </div>

      {/* Basic editor modal */}
      {editorImage && (
        <>
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-3xl overflow-visible rounded-2xl bg-white p-2 md:p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-end overflow-visible">
              <div className="flex flex-wrap items-center justify-end gap-2 overflow-visible">
                  <button
                    type="button"
                    className={`rounded-lg p-2 ${
                      drawMode ? "bg-[#3F51B5] text-white" : "text-[#3F51B5] bg-[#EEF1FF]"
                    }`}
                    onClick={() => {
                      setCropModeEnabled(false);
                      setShowTopDone(true);
                      updateDrawMode(!drawMode);
                    }}
                    title="Draw"
                  >
                    <div className="md:hidden">
                    <FaPen size={10} />
                    </div>
                    <div className="hidden md:block">
                    <FaPen size={14} />
                    </div>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-2 text-[#3F51B5] bg-[#EEF1FF]"
                    onClick={addText}
                    title="Add text"
                  >
                    <div className="md:hidden">
                    <MdTextFields size={12} />
                    </div>
                    <div className="hidden md:block">
                    <MdTextFields size={16} />
                    </div>
                  </button>
                  <button
                    ref={emojiAnchorRef}
                    type="button"
                    className={`rounded-lg p-2 ${
                      emojiPickerOpen
                        ? "bg-[#3F51B5] text-white"
                        : "text-[#3F51B5] bg-[#EEF1FF]"
                    }`}
                    onClick={() => {
                      setCropModeEnabled(false);
                      updateDrawMode(false);
                      setCircleToolActive(false);
                      setEmojiPickerOpen((o) => !o);
                    }}
                    title="Add emoji"
                    aria-expanded={emojiPickerOpen}
                    aria-haspopup="dialog"
                  >
                    <div className="md:hidden">
                    <FaRegSmile size={14} />
                    </div>
                    <div className="hidden md:block">
                    <FaRegSmile size={14} />
                    </div>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-2 text-[#3F51B5] bg-[#EEF1FF]"
                    onClick={addCircle}
                    title="Circle"
                  >
                    <div className="md:hidden">
                    <FaRegCircle size={12} />
                    </div>
                    <div className="hidden md:block">
                    <FaRegCircle size={14} />
                    </div>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-2 text-[#3F51B5] bg-[#EEF1FF]"
                    onClick={rotateImage}
                    title="Rotate"
                  >
                    <div className="md:hidden">
                    <MdRotate90DegreesCcw size={12} />
                    </div>
                    <div className="hidden md:block">
                    <MdRotate90DegreesCcw size={14} />
                    </div>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-2 text-[#3F51B5] bg-[#EEF1FF]"
                    onClick={undoLast}
                    title="Undo"
                  >
                    <div className="md:hidden">
                    <RiArrowGoBackLine size={12} />
                    </div>
                    <div className="hidden md:block">
                    <RiArrowGoBackLine size={14} />
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`rounded-lg p-2 ${
                      cropMode ? "bg-[#3F51B5] text-white" : "text-[#3F51B5] bg-[#EEF1FF]"
                    }`}
                    onClick={() => setCropModeEnabled(!cropMode)}
                    title="Crop"
                  >
                    <div className="md:hidden">
                    <MdCropSquare size={12} />
                    </div>
                    <div className="hidden md:block">
                    <MdCropSquare size={14} />
                    </div>
                  </button>
                  {(drawMode ||
                    isTextToolActive ||
                    emojiPickerOpen ||
                    circleToolActive) && (
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => handleColorChange(e.target.value)}
                      className="md:h-9 md:w-9 h-7 w-7 cursor-pointer rounded-md border border-gray-200"
                      title="Color"
                    />
                  )}
                  <button
                    type="button"
                    className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
                    onClick={requestCloseEditor}
                    aria-label="Close editor"
                  >
                    <IoClose size={18} />
                  </button>
              </div>
            </div>

            <div className="relative h-[60vh] w-full overflow-hidden rounded-xl bg-[#0f172a]">
              <canvas ref={editorCanvasElRef} className="h-full w-full" />
            </div>

            <div className="mt-4 flex justify-end items-center gap-2">
              <button
                type="button"
                className="rounded-full border border-gray-300 px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm text-gray-700"
                onClick={requestCloseEditor}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-full bg-[#3F51B5] px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm text-white"
                onClick={() => {
                  if (showTopDone) {
                    finishTopEditStep();
                  } else {
                    void handleDoneEditing();
                  }
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>

        {emojiPickerOpen && emojiPopoverTop != null && (
          <div
            role="dialog"
            aria-label="Choose emoji"
            className="fixed left-1/2 z-[135] max-h-[min(240px,45vh)] w-[min(280px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-lg"
            style={{ top: emojiPopoverTop }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-8 gap-0.5">
              {EDITOR_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-md text-xl hover:bg-gray-100"
                  onClick={() => addEmoji(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}

        {showDiscardConfirm && (
          <div
            className="fixed inset-0 z-[140] flex items-center justify-center bg-black/50 p-4"
            onClick={cancelDiscardDialog}
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="discard-edits-title"
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3
                id="discard-edits-title"
                className="text-lg font-semibold text-[#1C1C1C]"
              >
                Discard edits?
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                You have unsaved changes. Close without saving?
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-full border border-gray-300 px-3 py-1.4 md:px-4 md:py-2 text-xs md:text-sm font-medium text-gray-700 hover:bg-gray-50"
                  onClick={cancelDiscardDialog}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="rounded-full bg-red-600 px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium text-white hover:bg-red-700"
                  onClick={closeEditor}
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}
        </>
      )}
    </div>
  );
}
