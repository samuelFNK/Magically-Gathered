import { isLoaded, useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { CinzelDecorative_400Regular } from '@expo-google-fonts/cinzel-decorative/400Regular';
import { CinzelDecorative_700Bold } from '@expo-google-fonts/cinzel-decorative/700Bold';
import { CinzelDecorative_900Black } from '@expo-google-fonts/cinzel-decorative/900Black';
import React, { useState } from 'react';
import { Animated, AppState, Easing, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

SplashScreen.preventAutoHideAsync().catch(console.warn);

const { createTouches, holdDelay, repeatInterval } = require('./touches');
const { counterRows, rowLayout, tileSize, withMonarch, counterCount, updateBlessing } = require('./counterRows');
const { initialMonarch, monarchReducer } = require('./monarch');
const { engines, nextValue, counterColor } = require('./counters');
const { menuLayout } = require('./menuLayout');

const { ink, lightBlue, palette, swapColor, pickerGrid } = require('./playerColors');
const exitRadius = 24;
const soloExitTop = 4;
const dividerWidth = 4;
const menuGap = 6;
const optionRadius = 12;
// Distance from the X center to the center of the nearest rounded button corner.
const cornerDistance = exitRadius + menuGap + optionRadius;
const cornerBase = dividerWidth / 2 + menuGap + optionRadius;
const diagonalInset = cornerDistance / Math.SQRT2 - cornerBase;
const centeredInset = Math.sqrt(cornerDistance ** 2 - (optionRadius + menuGap / 2) ** 2) - cornerBase;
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

const fonts = {
  CinzelDecorative_400Regular, CinzelDecorative_700Bold, CinzelDecorative_900Black,
};

function typeface(family = 'CinzelDecorative_700Bold') {
  return isLoaded(family) ? { fontFamily: family } : { fontWeight: 'bold' };
}

function CheckBadge() {
  return (
    <View pointerEvents="none" style={styles.check}>
      <View style={{ width: 5, height: 9, borderRightWidth: 2, borderBottomWidth: 2,
        borderColor: ink, transform: [{ rotate: '45deg' }], marginBottom: 2 }} />
    </View>
  );
}

function ColorIcon({ size }) {
  return (
    <View pointerEvents="none" style={{ width: size, height: size, borderRadius: size / 2,
      overflow: 'hidden', borderWidth: 1, borderColor: 'white' }}>
      {[[palette[6], palette[7]], [palette[4], palette[1]]].map(([left, right]) => (
        <View key={left.name} style={styles.row}>
          <View style={{ flex: 1, backgroundColor: left.color }} />
          <View style={{ flex: 1, backgroundColor: right.color }} />
        </View>
      ))}
    </View>
  );
}

function Button({ label, onPress, disabled, style, textStyle, step }) {
  const timer = React.useRef(null);
  const stop = React.useCallback(() => {
    clearInterval(timer.current);
    timer.current = null;
  }, []);
  React.useLayoutEffect(() => {
    if (!step || disabled) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') stop();
    });
    return () => {
      subscription.remove();
      stop();
    };
  }, [step, disabled, stop]);

  function repeat() {
    stop();
    timer.current = setInterval(onPress, repeatInterval);
    onPress();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      delayLongPress={holdDelay}
      onLongPress={step ? repeat : undefined}
      onPressOut={step ? stop : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.button, style, { opacity: disabled ? 0.3 : pressed ? 0.65 : 1 }]}>
      {step ? (
        <View pointerEvents="none" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <View style={styles.stepStroke} />
          {step > 0 && <View style={[styles.stepStroke, { position: 'absolute', transform: [{ rotate: '90deg' }] }]} />}
        </View>
      ) : <Text maxFontSizeMultiplier={1.2} style={[styles.label, typeface(), textStyle]}>{label}</Text>}
    </Pressable>
  );
}

function Home({ count, setCount, start, active }) {
  return (
    <View style={styles.center}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.title, typeface('CinzelDecorative_900Black')]}>GATHERED</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.caption, typeface()]}>PLAYERS</Text>
      <View style={styles.selector}>
        <Button label="Fewer players" step={-1} disabled={!active || count === 1}
          onPress={() => setCount(n => Math.max(1, n - 1))} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.count, typeface()]}>{count}</Text>
        <Button label="More players" step={1} disabled={!active || count === 6}
          onPress={() => setCount(n => Math.min(6, n + 1))} />
      </View>
      <Button label="START" style={styles.start} textStyle={styles.startText} onPress={start} />
    </View>
  );
}

const crown = '\u265A\uFE0E';
const rook = '\u265C\uFE0E';
const categories = [
  { id: 'color', name: 'Colors' },
  { id: 'commander', name: 'Commander Damage', icon: '\u265B', opponents: true },
  { id: 'poison', name: 'Poison', icon: '\u2620\uFE0E', color: '#1b3912' },
  { id: 'monarch', name: 'Monarch', icon: crown },
  { id: 'blessing', name: "City's Blessing", icon: rook },
  engines,
  { id: 'counter', name: 'Counter', icon: '\u25CF' },
];

function StatusIcon({ icon, fontSize, lineHeight, halo, armed }) {
  return (
    <Text allowFontScaling={false} style={[halo && styles.halo,
      { color: armed ? '#ff2424' : 'black', fontSize },
      lineHeight != null && { lineHeight, includeFontPadding: false }]}>{icon}</Text>
  );
}

function Target({ panel, label, activate, repeat, lifeDelta, disabled, selected, blessing, style, children }) {
  const { player, touches } = panel;
  const [key] = useState(() => Symbol());
  return (
    <View accessible accessibilityRole="button"
      accessibilityLabel={'Player ' + (player + 1) + ', ' + label}
      accessibilityState={{ disabled, selected }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={disabled ? undefined : () => {
        touches.disarmExit();
        if (!blessing) panel.cancelBlessing?.();
        activate();
      }}
      ref={node => {
        if (node && panel.active) {
          touches.targets.set(key, { player, node, activate, repeat, lifeDelta, disabled, blessing });
        }
        else touches.targets.delete(key);
      }}
      style={style}>
      {children}
    </View>
  );
}

function pulse(scale) {
  scale.setValue(1);
  Animated.sequence([
    Animated.timing(scale, { toValue: 1.18, duration: 30, useNativeDriver: true }),
    Animated.timing(scale, { toValue: 1, duration: 50, useNativeDriver: true }),
  ]).start();
}

function Step({ panel, name, delta, size, change, valueScale, boxSize, disabled }) {
  const [scale] = useState(() => new Animated.Value(1));
  function activate() {
    pulse(scale);
    pulse(valueScale);
    change(delta);
  }
  return (
    <Target panel={panel} repeat disabled={disabled} lifeDelta={boxSize ? undefined : delta} activate={activate}
      style={boxSize ? [styles.counter, { width: boxSize, height: boxSize }] : styles.center}
      label={(delta < 0 ? 'Decrease ' : 'Increase ') + name}>
      <Animated.View pointerEvents="none" style={{
        width: size * 1.8, height: size * 1.8, transform: [{ scale }], opacity: disabled ? 0.35 : 1,
      }}>
        <Text allowFontScaling={false} style={[styles.sign, typeface(), panel.ink === '#ffffff' && styles.halo,
          { fontSize: size * 1.6, lineHeight: size * 1.8 }]}>
          {delta > 0 ? '+' : '\u2212'}
        </Text>
      </Animated.View>
    </Target>
  );
}

function PlayerIndicator({ color, size }) {
  return (
    <View pointerEvents="none" style={{
      backgroundColor: color, width: size, height: size, borderRadius: size / 3,
      borderColor: '#b8c5dc', borderWidth: 1,
    }} />
  );
}

function CounterTile({ panel, item, size, activate, editing, scale }) {
  const identity = item.identity ?? panel.players[item.opponent];
  const round = item.opponent == null;
  const action = editing ? 'Return to life' : 'Edit';
  return (
    <Target panel={panel} label={action + ', ' + item.name + ', ' + item.value} activate={activate}
      style={[styles.counter, { width: size, height: size, borderRadius: round ? size / 2 : size / 3,
        backgroundColor: counterColor(item) ?? identity?.color ?? '#fff9e9', borderColor: 'black', borderWidth: 0.75 }]}>
      {item.icon && (
        <Text allowFontScaling={false} style={[styles.counterIcon,
          { fontSize: size * 0.85, lineHeight: size }]}>
          {item.icon}
        </Text>
      )}
      <Animated.Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1}
        style={[styles.life, typeface(), (!!item.icon || identity?.foreground === '#ffffff') && styles.halo,
          { width: '96%', fontSize: size * 0.8,
          includeFontPadding: false }, scale && { transform: [{ scale }] }]}>
        {item.value}
      </Animated.Text>
    </Target>
  );
}

function Counter({ panel, item, value, change, width, height, rowHeight = 0, lifeFontSize, close, onLifeLayout }) {
  const [valueScale] = useState(() => new Animated.Value(1));
  const sign = Math.min(width * 0.1, height * 0.21, (height - 2 * rowHeight) * 0.65);
  if (item) {
    const boxSize = Math.min(width * 0.3, height * 0.6, 180);
    const step = delta => (
      <Step panel={panel} name={item.name} delta={delta} boxSize={boxSize}
        disabled={nextValue(item, delta) === item.value}
        size={Math.min(sign, boxSize * 0.45)} change={change} valueScale={valueScale} />
    );
    return (
      <View style={[styles.editor, { width, height }]}>
        {step(-1)}
        <CounterTile panel={panel} item={item} size={boxSize} editing scale={valueScale} activate={close} />
        {step(1)}
      </View>
    );
  }
  return (
    <View style={[styles.counter, { width, height }]}>
      <View style={[styles.actions, { top: rowHeight, bottom: rowHeight }]}>
        {[-1, 1].map(delta => (
          <Step key={delta} panel={panel} name="life" delta={delta}
            size={sign} change={change} valueScale={valueScale} />
        ))}
      </View>
      <Animated.Text pointerEvents="none" accessibilityLabel={value + ' life'} onLayout={onLifeLayout}
        adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1}
        style={[styles.life, typeface(), panel.ink === '#ffffff' && styles.halo, { fontSize: lifeFontSize, width: '32%',
          transform: [{ scale: valueScale }] }]}>{value}</Animated.Text>
    </View>
  );
}

function opponentChoices(panel, select) {
  return panel.players.flatMap((identity, i) => i === panel.player ? [] : [{
    color: identity.color, label: 'Player ' + (i + 1) + ', ' + identity.name, ...select(i),
  }]);
}

function ColorPicker({ panel, title, choices, width, height, grid, onSelected }) {
  const count = choices.length;
  const columns = Math.min(count, grid?.columns ?? count);
  const size = grid?.size ?? Math.floor(Math.min(64,
    (width - menuGap * (columns + 1)) / columns, height - 24 - menuGap * 3));
  const rows = Math.ceil(count / columns);
  const showTitle = height >= rows * size + (rows + 2) * menuGap + 20;
  return (
    <View style={[styles.center, { width, paddingBottom: menuGap }]}>
      {showTitle && <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1}
        style={[typeface(), { color: panel.ink, fontSize: 14, lineHeight: 20, marginBottom: menuGap }]}>
        {title}
      </Text>}
      <View style={[styles.grid, { width: columns * size + (columns - 1) * menuGap }]}>
        {choices.map(({ label, color, selected, disabled, activate }) => (
          <Target key={label} panel={panel} label={title + ', ' + label} selected={selected}
            disabled={disabled} activate={() => {
              activate();
              onSelected?.();
            }}
            style={[styles.option, { width: size, height: size },
              selected && styles.selected, disabled && styles.taken]}>
            <PlayerIndicator color={color} size={size * (grid ? 0.72 : 0.6)} />
            {selected && <CheckBadge />}
          </Target>
        ))}
      </View>
    </View>
  );
}

function Menu({ panel, picker, setPicker, selectColor, counters, toggle, full, width, height, layout, offset }) {
  const { player, players } = panel;
  if (picker) {
    function counterChoice(item) {
      const selected = !!counters[item.id];
      return { selected, disabled: full && !selected, activate: () => toggle(item) };
    }
    let choices;
    if (picker.opponents) {
      choices = opponentChoices(panel, i => counterChoice({
        id: picker.id + ':' + i, name: picker.name + ' from Player ' + (i + 1), opponent: i,
      }));
    } else if (picker.id === 'counter') {
      choices = palette.filter(identity => !players.includes(identity)).map(identity => {
        const slot = panel.slots.indexOf(identity);
        return { color: identity.color, label: identity.name, ...counterChoice({ id: 'counter:' + slot, slot }) };
      });
    } else choices = palette.map(identity => ({
      color: identity.color, label: identity.name,
      selected: players[player] === identity,
      disabled: players[player] !== identity && players.includes(identity),
      activate: () => selectColor(player, identity),
    }));
    return <ColorPicker panel={panel} title={picker.name} choices={choices} width={width} height={height}
      grid={pickerGrid(width, height, menuGap)} onSelected={() => setPicker(null)} />;
  }

  const { rows, columns, contentWidth, cellWidth, cellHeight } = layout;
  const fontSize = Math.min(24, cellHeight * 0.36, cellWidth * 0.53);

  function option(item) {
    const counterGroup = item.opponents || item.id === 'counter';
    const group = counterGroup || item.id === 'color';
    const monarch = item.id === 'monarch';
    const selected = counterGroup
      ? Object.keys(counters).some(id => id.startsWith(item.id + ':'))
      : monarch ? panel.isMonarch : !!counters[item.id];
    const blessing = item.id === 'blessing';
    const disabled = group ? !!item.opponents && players.length === 1 : !monarch && !blessing && full && !selected;
    function activate() {
      if (monarch) panel.monarchAction('toggle');
      else if (blessing) panel.blessingAction('toggle');
      else if (group) setPicker(item);
      else toggle(item);
    }
    return (
      <Target key={item.id} panel={panel} label={item.name} selected={selected}
        disabled={disabled} activate={activate}
        style={[styles.option, { width: cellWidth, height: cellHeight },
          selected && styles.selected, disabled && { opacity: 0.4 }]}>
        {item.id === 'color' ? <ColorIcon size={fontSize} /> : monarch || blessing ? (
          <StatusIcon icon={item.icon} fontSize={fontSize} halo />
        ) : (
          <Text allowFontScaling={false} style={{ color: 'white', fontSize }}>{item.icon}</Text>
        )}
        <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}
          style={[styles.optionText, typeface(), { fontSize: Math.min(14, cellHeight * 0.23) }]}>
          {item.name}
        </Text>
        {selected && <CheckBadge />}
      </Target>
    );
  }

  return (
    <View style={{ width, height: height - menuGap, alignItems: 'center' }}>
      <View style={{ top: -offset, gap: menuGap, width: contentWidth }}>
        {Array.from({ length: rows }, (_, index) => (
          <View key={index} style={styles.rowOptions}>
            {categories.slice(index * columns, (index + 1) * columns).map(option)}
          </View>
        ))}
      </View>
    </View>
  );
}

// Reserve the visible digits and a small gap, excluding the font's line padding.
const digitSpace = 0.86;
function lifeSize(width, height) {
  return Math.min(156, width * 0.25, height * 0.65);
}

function Panel({ player, players, slots, selectColor, rotate, touches, edges, monarch, dispatchMonarch, onLifeLayout, table }) {
  const count = players.length;
  const [life, setLife] = useState(40);
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(null);
  const [menuOffset, setMenuOffset] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const busy = React.useRef(false);
  const [counters, setCounters] = useState({});
  const [blessingScale] = useState(() => new Animated.Value(1));
  const blessingAction = action => setCounters(previous => updateBlessing(previous, action));
  const cancelBlessing = counters.blessing?.armed ? () => blessingAction('cancel') : undefined;
  const [editing, setEditing] = useState(null);
  const items = Object.values(counters).map(item => {
    if (item.slot == null) return item;
    const identity = slots[item.slot];
    return { ...item, identity, name: identity.name + ' Counter' };
  });
  const edited = items.find(item => item.id === editing);
  const closeEditor = () => setEditing(null);
  React.useLayoutEffect(() => {
    touches.cancelPlayer(player);
  }, [editing, player, touches]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const sideways = sides.includes(rotate);
  const width = (sideways ? size.height : size.width) - dividerWidth;
  const height = (sideways ? size.width : size.height) - dividerWidth;
  const lifePage = React.useRef(null);
  const menuPage = React.useRef(null);
  const isMonarch = monarch.owner === player;
  React.useLayoutEffect(() => {
    setCounters(previous => withMonarch(previous, isMonarch));
  }, [isMonarch]);
  const choosing = isMonarch && monarch.choosing && !open;
  const monarchAction = (type, recipient) => dispatchMonarch({ type, player, recipient });
  const panel = { player, players, slots, touches, active: !open, ink: players[player].foreground || ink,
    isMonarch, monarchAction, blessingAction, cancelBlessing };
  const translateY = React.useMemo(() => progress.interpolate({
    inputRange: [0, 1], outputRange: [0, -height],
  }), [progress, height]);
  // The menu shade covers the extended background while controls stay in the safe area.
  const shadeTravel = {
    '0deg': size.height - edges.top - edges.bottom,
    '180deg': -(size.height - edges.top - edges.bottom),
    '90deg': -(size.width - edges.left - edges.right),
    '-90deg': size.width - edges.left - edges.right,
  }[rotate];
  const shadeOffset = React.useMemo(() => progress.interpolate({
    inputRange: [0, 1], outputRange: [shadeTravel, 0],
  }), [progress, shadeTravel]);
  const dividerOpacity = React.useMemo(() => progress.interpolate({
    inputRange: [0, 0.01, 0.99, 1], outputRange: [0, 1, 1, 0],
  }), [progress]);
  const leadingEdge = {
    '0deg': 'borderTopWidth', '180deg': 'borderBottomWidth',
    '90deg': 'borderRightWidth', '-90deg': 'borderLeftWidth',
  }[rotate];

  function settle(next, distance, speed) {
    const remaining = next === open ? distance : height - distance;
    Animated.timing(progress, {
      toValue: next ? 1 : 0,
      duration: Math.min(280, Math.round(remaining / Math.max(0.65, speed))),
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setOpen(next);
        if (!next) setMenuOffset(0);
      }
      busy.current = false;
    });
  }
  // Allow the first three counters to share a row even on narrow seats.
  const perRow = Math.max(3, Math.floor(width / 96));
  const capacity = perRow * 2;
  const [topRow, bottomRow] = counterRows(items);
  // The center button overlaps the player's local top edge at these seats.
  const facesExit = count === 2 || (count === 3 && player === 2) ||
    (count >= 5 && (player === 2 || player === 3));
  const inset = facesExit ? exitRadius : 0;
  const cornerExit = sideways && (count === 3 || count === 4);
  const exitOnRight = (player < 2) === (rotate === '90deg');
  const sideInset = cornerExit ? diagonalInset : 0;
  const menuInset = count === 1 ? soloExitTop + centeredInset + exitRadius
    : facesExit ? centeredInset : sideInset;
  const layout = menuLayout(table, width - sideInset, height - menuInset,
    categories.length, menuGap, dividerWidth, centeredInset);
  const offset = Math.min(layout.limit, menuOffset);
  const spaceAboveLife = (height - lifeSize(width, height) * digitSpace) / 2;
  // Compact the optional rows first, keeping their controls usable on small screens.
  const rowHeight = items.length
    ? Math.min(height * 0.29 + inset / 2, height * 0.35, width * 0.27 + inset, 128 + inset,
        Math.max(36 + inset, spaceAboveLife))
    : 0;
  const lifeFontSize = Math.min(lifeSize(width, height), (height - 2 * rowHeight) / digitSpace);

  function toggle(item) {
    setCounters(previous => {
      if (previous[item.id]) {
        const next = { ...previous };
        delete next[item.id];
        return next;
      }
      if (counterCount(previous) >= capacity) return previous;
      return { ...previous, [item.id]: { ...item, value: 0 } };
    });
  }

  function changeEdited(delta) {
    setCounters(previous => {
      const current = previous[editing];
      if (!current) return previous;
      const value = nextValue(current, delta);
      if (value === current.value) return previous;
      return { ...previous, [editing]: { ...current, value } };
    });
  }

  function row(entries, edge) {
    if (!entries.length) return null;
    const clearance = edge === 'top' ? inset : 0;
    const size = tileSize(width, rowHeight - clearance, entries.length, menuGap);
    const layout = rowLayout(height, lifeFontSize, size, clearance);
    const symbolSize = layout.height * 0.8;
    return (
      <View style={[styles.symbolRow, { width, height: layout.height, [edge]: layout.offset }]}>
        {entries.map(item => item.id === 'monarch' ? (
          <Target key={item.id} panel={panel} label="Monarch, choose a recipient" disabled={count === 1}
            activate={() => monarchAction('choose')}
            style={[styles.counter, { width: layout.height, height: layout.height }]}>
            <StatusIcon icon={crown} fontSize={symbolSize} lineHeight={layout.height} halo={panel.ink === '#ffffff'} />
          </Target>
        ) : item.id === 'blessing' ? (
          <Target key={item.id} panel={panel} blessing
            label={item.armed ? "Remove City's Blessing" : "City's Blessing, tap twice to remove"}
            activate={() => {
              if (!item.armed) pulse(blessingScale);
              blessingAction('press');
            }}
            style={[styles.counter, { width: layout.height, height: layout.height }]}>
            <Animated.View style={{ transform: [{ scale: blessingScale }] }}>
              <StatusIcon icon={rook} fontSize={symbolSize} lineHeight={layout.height} halo={panel.ink === '#ffffff'} armed={item.armed} />
            </Animated.View>
          </Target>
        ) : (
          <CounterTile key={item.id} panel={panel} item={item} size={symbolSize}
            activate={() => setEditing(item.id)} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.center}
      ref={node => {
        if (node) touches.panels.set(player, {
          node, player, rotate, open, width, height, busy, settle, cancelBlessing, closeEditor: edited ? closeEditor : null,
          page: open ? menuPage : lifePage,
          scroll: open && !picker && layout.limit > 0
            ? { offset, limit: layout.limit, set: setMenuOffset } : null,
          dismissPicker: choosing ? () => monarchAction('dismiss') : open && picker ? () => setPicker(null) : null,
          slide: value => progress.setValue(value),
        });
        else touches.panels.delete(player);
      }}
      onLayout={event => setSize(event.nativeEvent.layout)}>
      <View pointerEvents="none" style={[styles.backdrop, edges, { backgroundColor: players[player].color }]}>
        <Animated.View style={[styles.shade, {
          transform: [sideways ? { translateX: shadeOffset } : { translateY: shadeOffset }],
        }]}>
          <Animated.View style={{ flex: 1, borderColor: 'black', [leadingEdge]: dividerWidth, opacity: dividerOpacity }} />
        </Animated.View>
      </View>
      {width > 0 && height > 0 && (
        <View style={[styles.controls, { width, height, transform: [{ rotate }] }]}>
          <Animated.View style={{ width, height: height * 2, transform: [{ translateY }] }}>
            <View ref={lifePage} collapsable={false} style={[styles.page, { height }]} accessibilityElementsHidden={open}
              importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
              {edited ? (
                <Counter key={editing} panel={panel} item={edited} width={width} height={height}
                  change={changeEdited} close={closeEditor} />
              ) : choosing ? (
                <ColorPicker panel={panel} title="Pass the Monarch" width={width} height={height}
                  choices={opponentChoices(panel, i => ({ activate: () => monarchAction('transfer', i) }))} />
              ) : (
                <>
                  <Counter panel={panel} value={life} width={width} height={height} rowHeight={rowHeight}
                    onLifeLayout={onLifeLayout}
                    lifeFontSize={lifeFontSize} change={delta => setLife(value => value + delta)} />
                  {row(topRow, 'top')}
                  {row(bottomRow, 'bottom')}
                </>
              )}
            </View>
            <View ref={menuPage} collapsable={false} style={[styles.page, styles.menu, {
              height, paddingTop: menuInset + menuGap,
              paddingLeft: exitOnRight ? 0 : sideInset,
              paddingRight: exitOnRight ? sideInset : 0,
            }]}
              accessibilityElementsHidden={!open}
              importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
              <Menu panel={{ ...panel, active: open }} picker={picker} setPicker={setPicker} layout={layout} offset={offset}
                selectColor={selectColor} counters={counters}
                toggle={toggle} full={counterCount(counters) >= capacity} width={width - sideInset} height={height - menuInset} />
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

function Table({ count, exit, onPlayerReady }) {
  const insets = useSafeAreaInsets();
  const [table, setTable] = useState(null);
  const [slots, setSlots] = useState(palette);
  const players = slots.slice(0, count);
  const [monarch, dispatchMonarch] = React.useReducer(monarchReducer, initialMonarch);
  function selectColor(player, identity) {
    setSlots(current => swapColor(current, count, player, identity));
  }
  const exitRef = React.useRef(null);
  const [exitScale] = useState(() => new Animated.Value(1));
  const [armed, setArmed] = useState(false);
  const [touches] = useState(() => createTouches({
    ref: exitRef,
    activate: exit,
    setArmed(next) {
      if (next) pulse(exitScale);
      setArmed(next);
    },
  }));
  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') touches.stopAll();
    });
    return () => {
      subscription.remove();
      touches.stopAll();
    };
  }, [touches]);
  return (
    <SafeAreaView style={styles.screen} pointerEvents="box-only" {...touches.handlers}>
      <View style={styles.screen} onLayout={event => setTable(event.nativeEvent.layout)}>
        {table && layouts[count].map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((rotate, j) => (
              <Panel key={j} table={table} player={count === 2 ? i : i * 2 + j} rotate={rotate}
                onLifeLayout={onPlayerReady && (() => onPlayerReady(i, j))}
                edges={{
                  top: i === 0 ? -insets.top : dividerWidth / 2,
                  bottom: i === layouts[count].length - 1 ? -insets.bottom : dividerWidth / 2,
                  left: j === 0 ? -insets.left : dividerWidth / 2,
                  right: j === row.length - 1 ? -insets.right : dividerWidth / 2,
                }}
                players={players} slots={slots} selectColor={selectColor} touches={touches}
                monarch={monarch} dispatchMonarch={dispatchMonarch} />
            ))}
          </View>
        ))}
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.exit,
          { left: -insets.left, right: -insets.right }, count === 1 && styles.soloExit]}>
          <View ref={exitRef} collapsable={false} accessible accessibilityRole="button"
            accessibilityLabel={armed ? 'Confirm return to main menu' : 'Return to main menu'}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={touches.pressExit}>
            <Animated.View style={[styles.button, styles.exitButton, armed && styles.exitArmed,
              { transform: [{ scale: exitScale }] }]}>
              <Text allowFontScaling={false} style={[styles.exitIcon, typeface('CinzelDecorative_400Regular')]}>x</Text>
            </Animated.View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fonts);
  const [count, setCount] = useState(4);
  const [screen, setScreen] = useState('home');
  const [menuOpacity] = useState(() => new Animated.Value(1));
  const ready = React.useRef(new Set());
  const fading = React.useRef(false);

  function fadeTo(destination) {
    if (fading.current) return;
    fading.current = true;
    Animated.timing(menuOpacity, {
      toValue: destination === 'home' ? 1 : 0,
      duration: 110,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      fading.current = false;
      setScreen(destination);
    });
  }

  function onPlayerReady(row, column) {
    // Layout can fire repeatedly for the same life total.
    if (ready.current.size >= count) return;
    ready.current.add(row + ',' + column);
    if (ready.current.size === count) fadeTo('playing');
  }

  function exit() {
    ready.current.clear();
    setScreen('returning');
  }
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      {screen !== 'home' && (
        <Table count={count} exit={exit} onPlayerReady={screen === 'starting' ? onPlayerReady : undefined} />
      )}
      {screen !== 'playing' && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.screen, { opacity: menuOpacity }]}
          onLayout={screen === 'returning' ? () => fadeTo('home') : () => SplashScreen.hide()}
          pointerEvents={screen === 'home' ? 'auto' : 'box-only'}>
          <SafeAreaView style={styles.screen}>
            <Home active={screen === 'home'} count={count} setCount={setCount} start={() => setScreen('starting')} />
          </SafeAreaView>
        </Animated.View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { maxWidth: '92%', fontSize: 44, color: 'white', marginBottom: 48 },
  caption: { color: lightBlue, letterSpacing: 3 },
  selector: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  count: { width: 112, textAlign: 'center', color: 'white', fontSize: 64 },
  button: { minWidth: 48, minHeight: 44, borderRadius: 16, backgroundColor: ink,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#495369' },
  label: { color: 'white', fontSize: 23 },
  start: { width: 208, height: 58, backgroundColor: '#b8c5dc', marginTop: 16 },
  startText: { color: ink, fontSize: 20 },
  row: { flex: 1, flexDirection: 'row' },
  backdrop: { position: 'absolute', overflow: 'hidden' },
  shade: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.15)' },
  controls: { position: 'absolute', overflow: 'hidden' },
  page: { alignItems: 'center', justifyContent: 'center' },
  menu: { justifyContent: 'flex-start', gap: menuGap, overflow: 'hidden' },
  counter: { alignItems: 'center', justifyContent: 'center' },
  editor: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  symbolRow: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: menuGap },
  rowOptions: { flexDirection: 'row', gap: menuGap },
  counterIcon: { position: 'absolute', color: 'black', opacity: 0.75, includeFontPadding: false },
  option: { borderRadius: optionRadius, backgroundColor: ink, borderWidth: 2,
    borderColor: '#495369', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  selected: { borderColor: 'white' },
  taken: { backgroundColor: '#727780', borderColor: '#727780', opacity: 0.45 },
  optionText: { color: 'white' },
  stepStroke: { width: 18, height: 3, borderRadius: 2, backgroundColor: 'white' },
  check: { position: 'absolute', top: 1, right: 1, width: 15, height: 15, borderRadius: 8,
    backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
  halo: { textShadowColor: 'white', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 },
  life: { color: 'black', textAlign: 'center', fontVariant: ['tabular-nums'] },
  actions: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  sign: { color: 'black', textAlign: 'center', includeFontPadding: false },
  exit: { alignItems: 'center', justifyContent: 'center' },
  soloExit: { justifyContent: 'flex-start', paddingTop: soloExitTop },
  exitIcon: { color: 'white', fontSize: 20, includeFontPadding: false, textAlign: 'center' },
  exitButton: { width: exitRadius * 2, height: exitRadius * 2, borderRadius: exitRadius },
  exitArmed: { backgroundColor: '#c62232', borderColor: '#ff8791' },
});
