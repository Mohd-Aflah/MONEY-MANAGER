import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useToast, hideToast } from "@/lib/toast";

export function ToastHost() {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 72, alignItems: "center", paddingHorizontal: 16 }}>
      <Animated.View
        key={toast.id}
        entering={FadeInDown.duration(180)}
        exiting={FadeOutDown.duration(150)}
        accessibilityLiveRegion="polite"
        style={{ flexDirection: "row", alignItems: "center", gap: 16, maxWidth: 480, width: "100%", paddingLeft: 16, paddingRight: 8, minHeight: 48, borderRadius: 14, backgroundColor: "#1f1f23", boxShadow: "0 6px 20px rgba(0,0,0,0.25)" }}
      >
        <Text style={{ color: "#fff", flex: 1, fontSize: 15, paddingVertical: 12 }}>{toast.message}</Text>
        {toast.action && (
          <Pressable
            onPress={() => {
              // Hide first: the action may show a toast of its own.
              const action = toast.action!;
              hideToast();
              action.onPress();
            }}
            hitSlop={8}
            style={{ paddingHorizontal: 10, paddingVertical: 8 }}
          >
            <Text style={{ color: "#c4b5fd", fontWeight: "700", fontSize: 15 }}>{toast.action.label}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
