export default {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
    theme: {
        extend: {
            colors: {
                "c-bg": "#0f0a08",
                "c-surface": "#1a1008",
                "c-border": "#2a1a10",
                "c-accent": "#ff6b35",
                "c-accent2": "#ff9500",
                "c-text": "#f5e6d3",
                "c-muted": "#8a7060",
            },
            fontFamily: {
                display: ["DM Serif Display", "serif"],
                sans: ["DM Sans", "sans-serif"],
            },
            borderRadius: {
                cothon: "12px",
            },
        },
    },
    plugins: [],
}
