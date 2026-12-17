import type { NativeSystemControls } from "@cosmicdrift/kumiko-renderer/native";
import { androidSystemControls } from "@cosmicdrift/kumiko-renderer/native-android";
import { iosSplitControls, iosSystemControls } from "@cosmicdrift/kumiko-renderer/native-ios";
import * as Clipboard from "expo-clipboard";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const secureStorage: NonNullable<NativeSystemControls["secureStorage"]> = {
  getItem: async (key) => (await SecureStore.getItemAsync(key)) ?? undefined,
  setItem: (key, value) =>
    SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

const platformControls: NativeSystemControls =
  Platform.OS === "android" ? androidSystemControls : { ...iosSystemControls, ...iosSplitControls };

// ShowPony has no file, photo, audio or push fields, so the template's pickers, recorder and notifications are left out.
export const deviceControls: NativeSystemControls = {
  ...platformControls,
  copyText: async (text) => {
    await Clipboard.setStringAsync(text);
  },
  secureStorage,
};
