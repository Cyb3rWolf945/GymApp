import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, PanResponder, Platform, Pressable, ScrollView, View, findNodeHandle, useWindowDimensions } from 'react-native';
import { en } from '../copy/en';
import { NATIVE_DRIVER, useReducedMotion } from '../motion';
import { motion, useBreakpoint, useTheme } from '../theme';
import { MaterialLayers, webBlurStyle } from './Material';
import { PrimaryScope } from './primaryAction';
import { type SheetSnap, escapeClosesSheet, settleSheet, sheetHeights, toggleSnap } from './logic';
import { Text } from './Text';

interface Props {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Accessible name when the visible title is rendered inside the content (the account sheet). */
  ariaLabel?: string;
  /** Content above the title, e.g. the account / plan step pills. */
  header?: ReactNode;
  /** Accessible name of the close area (tap outside the sheet). */
  closeLabel?: string;
  /** Tapping outside closes the sheet (default). Off for sheets that must be answered, or closed on purpose (Escape / back). */
  dismissOnBackdrop?: boolean;
  /** From which width the sheet becomes a centred dialog: `expanded` (1024 px, default) or `medium` (600 px). */
  dialogFrom?: 'medium' | 'expanded';
  /** Widest the centred dialog gets (px). */
  dialogMaxWidth?: number;
  /** Stays pinned below the scrolling content (a primary button that must always be reachable). */
  footer?: ReactNode;
  /** The sheet takes almost the full height (long content such as plan cards) instead of fitting its content. */
  tall?: boolean;
  /** Phone: open at almost full height instead of half (a sheet with a lot to read and a pinned button). */
  openFull?: boolean;
  /** When this changes while open, focus moves back to the dialog (a new step has a new title to announce). */
  focusKey?: string;
  children: ReactNode;
}

/** Move focus into the sheet when it opens: the keyboard cursor on the web, the screen reader's focus on the phone. */
function useFocusOnOpen(visible: boolean, focusKey?: string) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!visible) return;
    const id = setTimeout(() => {
      const node = ref.current;
      if (!node) return;
      if (Platform.OS === 'web') (node as unknown as { focus?: () => void }).focus?.();
      else {
        const tag = findNodeHandle(node);
        if (tag) AccessibilityInfo.setAccessibilityFocus(tag);
      }
    }, 50); // after the modal has mounted its content
    return () => clearTimeout(id);
  }, [visible, focusKey]);
  return ref;
}

export function BottomSheet({ visible, onClose, title, ariaLabel, header, closeLabel = 'Close', dismissOnBackdrop = true, dialogFrom = 'expanded', dialogMaxWidth = 520, footer, tall = false, openFull = false, focusKey, children }: Props) {
  const { colors, materials, radius, spacing } = useTheme();
  const bp = useBreakpoint();
  const focusRef = useFocusOnOpen(visible, focusKey);
  const reduced = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  // Phone sheets: a handle to drag (or press), two heights, and a drag down past the lower one closes the sheet.
  const [snap, setSnap] = useState<SheetSnap>(openFull ? 'full' : 'half');
  const drag = useRef(new Animated.Value(0)).current;
  const latest = useRef({ snap, onClose, canClose: dismissOnBackdrop });
  latest.current = { snap, onClose, canClose: dismissOnBackdrop };
  useEffect(() => {
    if (visible) setSnap(openFull ? 'full' : 'half');
    drag.setValue(0);
  }, [visible, drag, openFull]);
  const handle = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_e, g) => {
          // A press without a drag switches the height; a drag settles where it was let go.
          const to = Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6 ? toggleSnap(latest.current.snap) : settleSheet(latest.current.snap, g.dy, g.vy);
          // A sheet that must be answered (no tapping outside) is not closed by a drag either.
          if (to === 'close') {
            if (latest.current.canClose) latest.current.onClose();
          } else setSnap(to);
          if (reduced) drag.setValue(0);
          else Animated.spring(drag, { toValue: 0, ...motion.springs.sheet, useNativeDriver: NATIVE_DRIVER }).start();
        },
        onPanResponderTerminate: () => drag.setValue(0),
      }),
    [drag, reduced],
  );
  const heights = sheetHeights(windowHeight);
  // Esc closes the sheet on the web (the modal does not do it by itself), unless the sheet must be answered.
  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => escapeClosesSheet(e.key, latest.current.canClose) && latest.current.onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible]);
  // Slides up from the bottom, or only fades with reduced motion.
  const sheetAnimation = useReducedMotion() ? 'fade' : 'slide';
  /** The dimmed area behind the sheet: a close button, or just a dim layer when tapping outside must do nothing. */
  const backdrop = (position: 'absolute' | 'fill') => {
    const style = position === 'absolute' ? ({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay } as const) : { flex: 1, backgroundColor: colors.overlay };
    return dismissOnBackdrop ? <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={style} /> : <View style={style} />;
  };
  const dialog = dialogFrom === 'medium' ? bp !== 'compact' : bp === 'expanded';
  if (dialog) {
    // Wide screens: a centred dialog with a capped width instead of a sheet stuck to the bottom edge.
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <PrimaryScope>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          {backdrop('absolute')}
          <View
            ref={focusRef}
            tabIndex={-1}
            accessibilityViewIsModal
            role="dialog"
            aria-modal
            aria-label={title ?? ariaLabel}
            style={{ width: '100%', maxWidth: dialogMaxWidth, maxHeight: '90%', ...(tall ? { height: '90%' } : null), backgroundColor: colors.card, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.lg }}
          >
            {header}
            {title ? <Text variant="heading" accessibilityRole="header">{title}</Text> : null}
            <ScrollView style={tall ? { flex: 1 } : undefined} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.lg }}>{children}</ScrollView>
            {footer ? <View style={{ gap: spacing.sm }}>{footer}</View> : null}
          </View>
        </View>
        </PrimaryScope>
      </Modal>
    );
  }
  // "half" of a sheet that is not `tall` is the height of its content (as before); `tall` sheets open at about half the window.
  const sheetHeight = snap === 'full' ? heights.full : tall ? heights.half : undefined;
  return (
    <Modal visible={visible} transparent animationType={sheetAnimation} onRequestClose={onClose}>
      <PrimaryScope>
      {backdrop('fill')}
      <Animated.View
        ref={focusRef as never}
        tabIndex={-1}
        accessibilityViewIsModal
        role="dialog"
        aria-modal
        aria-label={title ?? ariaLabel}
        style={{
          maxHeight: '90%',
          ...(sheetHeight ? { height: sheetHeight } : null),
          transform: [{ translateY: drag }],
          // A "thick" material: translucent and blurred (backdrop-filter on the web, expo-blur on phones), clipped to the corners.
          overflow: 'hidden',
          ...(webBlurStyle(materials.thick.blur) ?? null),
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
          padding: spacing.xl,
          paddingBottom: spacing.xxxl,
          gap: spacing.lg,
        }}
      >
        <MaterialLayers thickness="thick" />
        {/* The handle: drag it, or press it (or Enter/Space) to switch between the two heights. */}
        <View
          {...handle.panHandlers}
          testID="sheet-handle"
          accessible
          accessibilityRole="button"
          accessibilityLabel={snap === 'half' ? en.common.sheetMore : en.common.sheetLess}
          tabIndex={0}
          {...({
            // Web only: Enter or Space on the focused handle switches the height.
            onKeyDown: (e: { key: string; preventDefault: () => void }) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSnap(toggleSnap(snap));
              }
            },
          } as object)}
          style={{ alignSelf: 'center', minWidth: 72, minHeight: 28, alignItems: 'center', justifyContent: 'center', marginTop: -spacing.md, marginBottom: -spacing.xs }}
        >
          <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: colors.tertiaryLabel, opacity: 0.6 }} />
        </View>
        {header}
        {title ? <Text variant="heading" accessibilityRole="header">{title}</Text> : null}
        <ScrollView style={sheetHeight ? { flex: 1 } : undefined} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.lg }}>{children}</ScrollView>
        {footer ? <View style={{ gap: spacing.sm }}>{footer}</View> : null}
      </Animated.View>
      </PrimaryScope>
    </Modal>
  );
}
