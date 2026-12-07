import { ReactNode } from 'react';
import { Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface DraggableModalProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}

export default function DraggableModal({ visible, onClose, children }: DraggableModalProps) {
  const translateY = useSharedValue(0);
  const context = useSharedValue({ y: 0 });
  const { height: windowHeight } = useWindowDimensions();

  const gesture = Gesture.Pan()
    .onStart(() => {
      context.value = { y: translateY.value };
    })
    .onUpdate((event) => {
      translateY.value = event.translationY + context.value.y;
      // Só permite arrastar para baixo
      translateY.value = Math.max(translateY.value, 0);
    })
    .onEnd(() => {
      // Se arrastar mais de 100px, fecha o modal
      if (translateY.value > 100) {
        runOnJS(onClose)();
        translateY.value = withSpring(SCREEN_HEIGHT);
      } else {
        // Senão, volta para a posição original
        translateY.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  // Reset position quando modal fecha/abre
  if (!visible && translateY.value !== 0) {
    translateY.value = 0;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* sobe a gaveta junto com o teclado (Modal não herda o ajuste da tela) */}
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onPress={onClose}
        >
          <Animated.View
            // altura em px: max-h em % não vale no navegador e a gaveta passava do topo da tela
            style={[animatedStyle, { backgroundColor: '#FFFBF5', maxHeight: windowHeight * 0.9 }]}
            className="rounded-t-3xl shadow-2xl pb-6"
            onStartShouldSetResponder={() => true}
          >
            {/* flexShrink: cabe no maxHeight da gaveta, senão um ScrollView filho cresce e não rola */}
            <Pressable style={{ flexShrink: 1 }} onPress={(e) => e.stopPropagation()}>
              {/* só o handle arrasta: no corpo inteiro, rolar a lista pra baixo fechava a gaveta */}
              <GestureDetector gesture={gesture}>
                <View className="flex h-8 w-full items-center justify-center pt-3 pb-2">
                  <View className="h-1.5 w-12 rounded-full bg-text-light/30" />
                </View>
              </GestureDetector>

              {children}
            </Pressable>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
