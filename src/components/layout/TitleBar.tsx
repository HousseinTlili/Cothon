import { Window } from "@tauri-apps/api/window";

const appWindow = new Window("main");

export function TitleBar() {
    return (
        <div
            data-tauri-drag-region
            className="titlebar"
        >
            <div data-tauri-drag-region className="titlebar-drag-area">
                <div className="titlebar-left">
                    <div className="app-dot" />
                    <span className="app-name">Cothon</span>
                </div>
            </div>

            <div className="titlebar-controls">
                <button
                    className="tb-btn minimize"
                    onClick={() => appWindow.minimize()}
                    title="Minimize"
                >
                    <span />
                </button>
                <button
                    className="tb-btn maximize"
                    onClick={async () => {
                        const maximized = await appWindow.isMaximized();
                        maximized ? appWindow.unmaximize() : appWindow.maximize();
                    }}
                    title="Maximize"
                >
                    <span />
                </button>
                <button
                    className="tb-btn close"
                    onClick={() => appWindow.close()}
                    title="Close"
                >
                    <span />
                </button>
            </div>
        </div>
    );
}
