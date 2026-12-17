import { PrimitivesProvider, useTranslation } from "@cosmicdrift/kumiko-renderer";
import {
  createNativePrimitives,
  type SignedOutHomeProps,
  useNativeTheme,
} from "@cosmicdrift/kumiko-renderer/native";
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { type ReactNode, useMemo } from "react";
import { InviteHome } from "./invite-home.tsx";
import { type InviteParamList, SignInOpenerContext } from "./invite-routes.ts";
import { InviteScreen } from "./invite-screen.tsx";

const Stack = createNativeStackNavigator<InviteParamList>();

/** What someone without an account sees: the invitation link field, the invitation, and the way to sign in as a host. */
export function SignedOutApp({ openSignIn }: SignedOutHomeProps): ReactNode {
  const t = useTranslation();
  const theme = useNativeTheme();
  const primitives = useMemo(() => createNativePrimitives(), []);
  const navigationTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.primary,
        background: theme.background,
        card: theme.background,
        text: theme.foreground,
        border: theme.borderRow,
      },
    };
  }, [theme]);

  return (
    <PrimitivesProvider value={primitives}>
      <SignInOpenerContext value={openSignIn}>
        <NavigationContainer theme={navigationTheme}>
          <Stack.Navigator
            screenOptions={{
              headerShadowVisible: false,
              contentStyle: { backgroundColor: theme.background },
            }}
          >
            <Stack.Screen name="home" component={InviteHome} options={{ headerShown: false }} />
            <Stack.Screen
              name="invite"
              component={InviteScreen}
              options={{
                title: t("mobile.invite.screenTitle"),
                headerBackButtonDisplayMode: "minimal",
              }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </SignInOpenerContext>
    </PrimitivesProvider>
  );
}
