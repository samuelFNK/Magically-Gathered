import React, { useState } from 'react';
import { Animated, AppState, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const colors = ['#89caff', '#ff9288', '#95e3bc', '#ffd477', '#c4acff', '#ffadd8'];
const sides = ['90deg', '-90deg'];
const bottom = ['0deg'];
const layouts = {
  1: [bottom],
  2: [['180deg'], bottom],
  3: [sides, bottom],
  4: [sides, sides],
  5: [sides, sides, bottom],
  6: [sides, sides, sides],
};

function Button({ label, onPress, disabled, style, textStyle, description }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description || label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, style, { opacity: disabled ? 0.3 : pressed ? 0.65 : 1 }]}>
      <Text maxFontSizeMultiplier={1.2} style={[styles.label, textStyle]}>{label}</Text>
    </Pressable>
  );
}

function Home({ count, setCount, start }) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Table Life</Text>
      <Text style={styles.caption}>PLAYERS</Text>
      <View style={styles.selector}>
        <Button label="−" description="Fewer players" disabled={count === 1}
          onPress={() => setCount(n => Math.max(1, n - 1))} />
        <Text style={styles.count}>{count}</Text>
        <Button label="+" description="More players" disabled={count === 6}
          onPress={() => setCount(n => Math.min(6, n + 1))} />
      </View>
      <Button label="Start" style={styles.start} textStyle={styles.startText} onPress={start} />
    </View>
  );
}

function LifeButton({ player, delta, size, onChange, buttons }) {
  const [scale] = useState(() => new Animated.Value(1));
  function activate() {
    scale.setValue(1);
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.18, duration: 30, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 50, useNativeDriver: true }),
    ]).start();
    onChange();
  }
  const key = player + ':' + delta;
  return (
    <View accessible accessibilityRole="button"
      accessibilityLabel={'Player ' + (player + 1) + (delta < 0 ? ' lose one life' : ' gain one life')}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={activate}
      ref={node => {
        if (node) buttons.set(key, { node, activate });
        else buttons.delete(key);
      }}
      style={styles.center}>
      <Animated.View pointerEvents="none" style={{ width: size, height: size, transform: [{ scale }] }}>
        <View style={[styles.bar, { top: '43%', width: '100%', height: '14%' }]} />
        {delta > 0 && <View style={[styles.bar, { left: '43%', height: '100%', width: '14%' }]} />}
      </Animated.View>
    </View>
  );
}

function Panel({ player, rotate, buttons }) {
  const [life, setLife] = useState(40);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Rotation changes the visible axes but leaves layout dimensions unchanged.
  const sideways = sides.includes(rotate);
  const width = sideways ? size.height : size.width;
  const height = sideways ? size.width : size.height;
  const signSize = 0.9 * Math.min(width * 0.11, height * 0.24);
  const fontSize = Math.min(156, width * 0.25, height * 0.65);

  return (
    <View style={[styles.center, styles.panel, { backgroundColor: colors[player] }]}
      onLayout={event => setSize(event.nativeEvent.layout)}>
      {width > 0 && (
        <View style={[styles.controls, { width, height, transform: [{ rotate }] }]}>
          <View style={styles.actions}>
            {[-1, 1].map(delta => (
              <LifeButton key={delta} player={player} delta={delta} size={signSize} buttons={buttons}
                onChange={() => setLife(value => value + delta)} />
            ))}
          </View>
          <Text pointerEvents="none" accessibilityLabel={'Player ' + (player + 1) + ', ' + life + ' life'}
            adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1}
            style={[styles.life, { fontSize }]}>{life}</Text>
        </View>
      )}
    </View>
  );
}

function contains(node, x, y) {
  const { left, right, top, bottom } = node.getBoundingClientRect();
  return x >= left && x < right && y >= top && y < bottom;
}

function startTouches(buttons, active, changes, exitNode) {
  for (const { identifier, pageX, pageY } of changes) {
    if (active.has(identifier)) continue;
    // Remember misses too, so a held finger cannot trigger a later tap.
    active.set(identifier, null);
    if (exitNode && contains(exitNode, pageX, pageY)) continue;
    for (const button of buttons.values()) {
      if (contains(button.node, pageX, pageY)) {
        button.activate();
        const repeat = () => {
          button.activate();
          active.set(identifier, setTimeout(repeat, 100));
        };
        active.set(identifier, setTimeout(repeat, 350));
        break;
      }
    }
  }
}

function stopTouch(active, identifier) {
  const timer = active.get(identifier);
  if (timer != null) clearTimeout(timer);
  active.delete(identifier);
}

function Table({ count, exit }) {
  const exitRef = React.useRef(null);
  const buttons = React.useRef(new Map()).current;
  const active = React.useRef(new Map()).current;
  React.useEffect(() => {
    const stopAll = () => {
      for (const id of active.keys()) stopTouch(active, id);
    };
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') stopAll();
    });
    return () => {
      subscription.remove();
      stopAll();
    };
  }, [active]);
  const release = event => {
    for (const touch of event.nativeEvent.changedTouches) stopTouch(active, touch.identifier);
  };
  return (
    <View style={styles.screen}
      onTouchStart={event => startTouches(buttons, active, event.nativeEvent.changedTouches, exitRef.current)}
      onTouchEnd={release}
      onTouchCancel={release}>
      {layouts[count].map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((rotate, j) => (
            <Panel key={j} player={count === 2 ? i : i * 2 + j} rotate={rotate} buttons={buttons} />
          ))}
        </View>
      ))}
      <View ref={exitRef} collapsable={false} style={styles.exit}>
        <Button label="×" description="Exit game" onPress={exit} />
      </View>
    </View>
  );
}

export default function App() {
  const [count, setCount] = useState(4);
  const [playing, setPlaying] = useState(false);
  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <SafeAreaView style={styles.screen}>
        {playing
          ? <Table count={count} exit={() => setPlaying(false)} />
          : <Home count={count} setCount={setCount} start={() => setPlaying(true)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const ink = '#101522';
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 44, fontWeight: '800', color: 'white', marginBottom: 48 },
  caption: { color: '#b8c5dc', fontWeight: '700', letterSpacing: 3 },
  selector: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  count: { width: 112, textAlign: 'center', color: 'white', fontSize: 64, fontWeight: '700' },
  button: { minWidth: 48, minHeight: 44, borderRadius: 16, backgroundColor: ink,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#495369' },
  label: { color: 'white', fontWeight: '700', fontSize: 23 },
  start: { width: 208, height: 58, backgroundColor: colors[2], marginTop: 16 },
  startText: { color: ink, fontSize: 20 },
  row: { flex: 1, flexDirection: 'row' },
  panel: { borderWidth: 2, borderColor: ink },
  controls: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  life: { color: ink, fontWeight: '800', textAlign: 'center', width: '32%', fontVariant: ['tabular-nums'] },
  actions: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  bar: { position: 'absolute', backgroundColor: ink, borderRadius: 100 },
  exit: { position: 'absolute', top: 4, right: 4, borderRadius: 12 },
});
