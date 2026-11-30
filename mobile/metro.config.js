// Metro ayarı. Native build'leri ETKİLEMEZ: yalnız web (tarayıcı) paketinde, tarayıcıda
// çalışamayan native modülleri boş bir taklide yönlendirir. Web sürümü yalnız ekran
// kaydı / tanıtım videosu içindir (npx expo start --web).
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

const WEB_TAKLIT = new Set([
  "react-native-google-mobile-ads",
  "react-native-purchases",
  "@react-native-google-signin/google-signin",
  "expo-tracking-transparency",
]);
const TAKLIT_YOLU = path.join(__dirname, "web-taklit", "bos.js");

const onceki = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && WEB_TAKLIT.has(moduleName)) {
    return { type: "sourceFile", filePath: TAKLIT_YOLU };
  }
  return (onceki ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
