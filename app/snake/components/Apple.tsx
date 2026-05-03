import React from "react";
import { View } from "react-native";

import { styles } from "../styles";
import { Position } from "../types";

type AppleProps = {
  position: Position;
  scale: number;
  size: number;
};

export function Apple({ position, scale, size }: AppleProps) {
  const lobeSize = size * 0.56;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.appleContainer,
        {
          height: size,
          left: position.x - size / 2,
          top: position.y - size / 2,
          transform: [{ scale }],
          width: size,
        },
      ]}
    >
      <View
        style={[
          styles.appleLobe,
          {
            borderRadius: lobeSize / 2,
            height: lobeSize,
            left: size * 0.08,
            top: size * 0.18,
            width: lobeSize,
          },
        ]}
      />
      <View
        style={[
          styles.appleLobe,
          {
            borderRadius: lobeSize / 2,
            height: lobeSize,
            right: size * 0.08,
            top: size * 0.18,
            width: lobeSize,
          },
        ]}
      />
      <View
        style={[
          styles.appleBody,
          {
            borderBottomLeftRadius: size * 0.36,
            borderBottomRightRadius: size * 0.36,
            borderTopLeftRadius: size * 0.18,
            borderTopRightRadius: size * 0.18,
            bottom: size * 0.06,
            height: size * 0.5,
            left: size * 0.14,
            width: size * 0.72,
          },
        ]}
      />
      <View
        style={[
          styles.appleShade,
          {
            borderRadius: size * 0.12,
            height: size * 0.22,
            left: size * 0.2,
            top: size * 0.34,
            width: size * 0.28,
          },
        ]}
      />
      <View
        style={[
          styles.appleStem,
          {
            borderRadius: size * 0.04,
            height: size * 0.18,
            left: size * 0.49,
            top: size * 0.02,
            width: Math.max(2, size * 0.08),
          },
        ]}
      />
      <View
        style={[
          styles.appleLeaf,
          {
            borderBottomLeftRadius: size * 0.18,
            borderBottomRightRadius: size * 0.18,
            borderTopLeftRadius: size * 0.18,
            borderTopRightRadius: size * 0.04,
            height: size * 0.15,
            left: size * 0.52,
            top: size * 0.06,
            transform: [{ rotate: "-30deg" }],
            width: size * 0.22,
          },
        ]}
      />
      <View
        style={[
          styles.appleHighlight,
          {
            borderRadius: size * 0.08,
            height: size * 0.08,
            left: size * 0.22,
            top: size * 0.3,
            transform: [{ rotate: "-25deg" }],
            width: size * 0.18,
          },
        ]}
      />
    </View>
  );
}
