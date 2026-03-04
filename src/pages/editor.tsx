import grapesjs from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import { useEffect, useRef } from "react";

const EditorPage = () => {
    const editorRef = useRef<any>(null);

    useEffect(() => {
        editorRef.current = grapesjs.init({
            container: "#gjs",
            height: "100vh",
            fromElement: false,

            storageManager: false, // IMPORTANT: Disable default storage

            blockManager: {
                appendTo: "#blocks",
            },
        });

        return () => {
            editorRef.current?.destroy();
        };
    }, []);

    return (
        <div className="flex">
            <div id="blocks" className="w-64 bg-gray-100 p-2"></div>
            <div id="gjs" className="flex-1"></div>
        </div>
    );
};

export default EditorPage;