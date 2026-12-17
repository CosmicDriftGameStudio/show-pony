import { createThemePlugin, defineAppTheme } from "@cosmicdrift/kumiko-renderer/web/theme-plugin";
import { showPonyColors } from "./theme-colors";

export const showPonyTheme = defineAppTheme({ colors: showPonyColors });

export default createThemePlugin(showPonyTheme);
