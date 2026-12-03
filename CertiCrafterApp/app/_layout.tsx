import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_700Bold_Italic,
} from '@expo-google-fonts/playfair-display';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Cinzel_400Regular, Cinzel_700Bold } from '@expo-google-fonts/cinzel';
import { GreatVibes_400Regular } from '@expo-google-fonts/great-vibes';
import { AppProvider, useApp } from '@/context/AppContext';
import { ToastBanner } from '@/components/ToastBanner';

SplashScreen.preventAutoHideAsync().catch(() => {});

const FULLSCREEN_SPLASH = require('../assets/images/splash.png');
const SPLASH_HOLD_MS = 2200;
const SPLASH_FADE_MS = 400;

function AppContent({
  fontsReady,
  onHydratedChange,
}: {
  fontsReady: boolean;
  onHydratedChange: (ready: boolean) => void;
}) {
  const { hydrated, theme, palette } = useApp();

  useEffect(() => {
    onHydratedChange(fontsReady && hydrated);
  }, [fontsReady, hydrated, onHydratedChange]);

  if (!fontsReady) {
    return null;
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{
            presentation: 'modal',
            headerShown: false,
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
      <ToastBanner />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_700Bold_Italic,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Cinzel_400Regular,
    Cinzel_700Bold,
    GreatVibes_400Regular,
  });

  const fontsReady = Boolean(fontsLoaded || fontError);
  const [appReady, setAppReady] = useState(false);
  const [holdComplete, setHoldComplete] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const splashOpacity = useRef(new Animated.Value(1)).current;
  const nativeHiddenRef = useRef(false);
  const fadeStartedRef = useRef(false);

  const handleRootLayout = useCallback(() => {
    if (nativeHiddenRef.current) return;
    nativeHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setHoldComplete(true);
    }, SPLASH_HOLD_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!appReady || !holdComplete || fadeStartedRef.current) return;
    fadeStartedRef.current = true;

    Animated.timing(splashOpacity, {
      toValue: 0,
      duration: SPLASH_FADE_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setSplashDone(true);
      }
    });
  }, [appReady, holdComplete, splashOpacity]);

  return (
    <SafeAreaProvider>
      <View style={styles.root} onLayout={handleRootLayout}>
        <AppProvider>
          <AppContent fontsReady={fontsReady} onHydratedChange={setAppReady} />
        </AppProvider>

        {!splashDone ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.splashOverlay,
              { opacity: splashOpacity },
            ]}
          >
            <StatusBar style="light" />
            <Image
              source={FULLSCREEN_SPLASH}
              resizeMode="cover"
              style={styles.splashImage}
            />
          </Animated.View>
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  splashOverlay: {
    backgroundColor: '#0A0A0A',
    zIndex: 999,
  },
  splashImage: {
    width: '100%',
    height: '100%',
  },
});
