import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/Canvas3D/Scene";
import { ControlPanel } from "@/components/Controls/ControlPanel";
import { EditorLayout } from "@/components/layouts/EditorLayout";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

export const Route = createFileRoute("/editor")({
    component: TerrainEditor,
});

function TerrainEditor() {
    const containerRef = useRef<HTMLDivElement>(null);

    // Simple entrance animation for the canvas
    useLayoutEffect(() => {
        gsap.fromTo(
            containerRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 1, ease: "power2.out" }
        );
    }, []);

    return (
        <EditorLayout sidebar={<ControlPanel />}>
            <div ref={containerRef} className="w-full h-full">
                <Scene />
            </div>
        </EditorLayout>
    );
}
