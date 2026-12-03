// Мост в страницу: только метка платформы и версия — никакого Node в рендерере.
const { contextBridge } = require("electron");
const version = (process.argv.find((a) => a.startsWith("--aurum-version=")) || "").split("=")[1] || "";
contextBridge.exposeInMainWorld("aurumNative", { platform: process.platform === "darwin" ? "macos" : "windows", version });
