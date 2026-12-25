import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline, type LatLng, type Region } from 'react-native-maps';

import { Card } from '@/src/components/Card';
import { ThemedText } from '@/src/components/ThemedText';
import type { TrackPoint } from '@/src/db/types';
import { useTheme } from '@/src/theme';

export interface SavedRouteMapProps {
  points: readonly Pick<TrackPoint, 'lat' | 'lng'>[];
  height?: number;
  style?: StyleProp<ViewStyle>;
}

const ROUTE_EDGE_PADDING = { top: 48, right: 48, bottom: 48, left: 48 };
const MIN_REGION_DELTA = 0.0025;

function computeBoundingRegion(coords: readonly LatLng[]): Region | undefined {
  if (coords.length === 0) return undefined;
  let minLat = coords[0].latitude;
  let maxLat = coords[0].latitude;
  let minLng = coords[0].longitude;
  let maxLng = coords[0].longitude;

  for (const c of coords) {
    if (c.latitude < minLat) minLat = c.latitude;
    if (c.latitude > maxLat) maxLat = c.latitude;
    if (c.longitude < minLng) minLng = c.longitude;
    if (c.longitude > maxLng) maxLng = c.longitude;
  }

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(MIN_REGION_DELTA, (maxLat - minLat) * 1.4),
    longitudeDelta: Math.max(MIN_REGION_DELTA, (maxLng - minLng) * 1.4),
  };
}

/** Static route map displaying a saved polyline with Start and Finish markers. */
export function SavedRouteMap({ points, height = 240, style }: SavedRouteMapProps) {
  const { scheme, colors, radius } = useTheme();
  const mapRef = useRef<MapView | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  const coordinates: LatLng[] = useMemo(
    () => points.map((p) => ({ latitude: p.lat, longitude: p.lng })),
    [points],
  );

  const initialRegion = useMemo(() => computeBoundingRegion(coordinates), [coordinates]);

  const fitRoute = useCallback(() => {
    if (coordinates.length < 2) return;
    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: ROUTE_EDGE_PADDING,
      animated: false,
    });
  }, [coordinates]);

  useEffect(() => {
    if (isMapReady) {
      fitRoute();
    }
  }, [isMapReady, fitRoute]);

  if (coordinates.length < 2) {
    return (
      <Card style={style}>
        <ThemedText variant="subtitle">Route Map</ThemedText>
        <ThemedText variant="muted">
          {coordinates.length === 0
            ? 'No GPS points were recorded for this activity.'
            : 'Only 1 GPS point was recorded — at least 2 points are needed to display a route.'}
        </ThemedText>
      </Card>
    );
  }

  const startCoord = coordinates[0];
  const finishCoord = coordinates[coordinates.length - 1];

  return (
    <View
      accessible
      accessibilityLabel={`Saved route map with ${coordinates.length} GPS points`}
      onLayout={fitRoute}
      style={[
        styles.container,
        {
          height,
          borderRadius: radius.md,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
        style,
      ]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        userInterfaceStyle={scheme}
        toolbarEnabled={false}
        onMapReady={() => {
          setIsMapReady(true);
          fitRoute();
        }}>
        <Polyline
          coordinates={coordinates}
          strokeColor={colors.primary}
          strokeWidth={4}
          lineCap="round"
          lineJoin="round"
        />
        <Marker
          coordinate={startCoord}
          title="Start"
          pinColor={colors.success}
          identifier="start"
        />
        <Marker
          coordinate={finishCoord}
          title="Finish"
          pinColor={colors.danger}
          identifier="finish"
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
