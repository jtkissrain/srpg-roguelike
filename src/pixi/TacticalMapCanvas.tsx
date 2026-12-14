import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { Application } from 'pixi.js';
import { TacticalMapScene, TacticalMapRenderProps } from './TacticalMapScene';

export interface TacticalMapCanvasHandle {
  panToTile: (x: number, y: number) => void;
  zoomBy: (delta: number) => void;
  resetCamera: () => void;
}

export const TacticalMapCanvas = React.forwardRef<
  TacticalMapCanvasHandle,
  TacticalMapRenderProps
>((props, ref) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TacticalMapScene | null>(null);
  const latestPropsRef = useRef<TacticalMapRenderProps>(props);
  latestPropsRef.current = props;

  useImperativeHandle(ref, () => ({
    panToTile: (x: number, y: number) => sceneRef.current?.panToTile(x, y, false),
    zoomBy: (delta: number) => sceneRef.current?.zoomBy(delta),
    resetCamera: () => sceneRef.current?.resetCamera(),
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let initialized = false;
    let localScene: TacticalMapScene | null = null;
    const app = new Application();

    void (async () => {
      await app.init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x0b0a09,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });
      initialized = true;

      if (cancelled) {
        // IMPORTANT: releaseGlobalResources: false prevents nuking other active PixiJS apps!
        app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
        return;
      }

      host.appendChild(app.canvas);
      const scene = new TacticalMapScene(app);
      localScene = scene;
      sceneRef.current = scene;
      scene.update(latestPropsRef.current);
    })();

    const onResize = () => {
      if (localScene) {
        localScene.update(latestPropsRef.current);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      if (localScene) {
        localScene.destroy();
        if (sceneRef.current === localScene) {
          sceneRef.current = null;
        }
        localScene = null;
      }
      if (initialized) {
        app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
      }
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.update(props);
  }, [props]);

  return <div ref={hostRef} className="h-full w-full relative overflow-hidden cursor-grab active:cursor-grabbing" />;
});

TacticalMapCanvas.displayName = 'TacticalMapCanvas';
