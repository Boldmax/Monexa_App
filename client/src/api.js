import axios from "axios";
import { Capacitor } from "@capacitor/core";

// When running as Android APK, the phone can't reach "localhost" —
// it needs your PC's actual local network IP (e.g. 192.168.x.x)
// Change VITE_SERVER_IP below to your PC's local IP address.
const SERVER_IP = process.env.REACT_APP_SERVER_IP || "192.168.1.100";
const SERVER_PORT = process.env.REACT_APP_SERVER_PORT || "5000";

const isNative = Capacitor.isNativePlatform();

const baseURL = isNative
  ? `http://${SERVER_IP}:${SERVER_PORT}`
  : (process.env.REACT_APP_API_URL || ""); // empty = uses CRA proxy (localhost:5000) in browser dev

const api = axios.create({ baseURL });

export default api;
