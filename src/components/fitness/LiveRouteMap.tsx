import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline, type LatLng } from 'react-native-maps';

import { ThemedText } from '@/src/components/ThemedText';
import type { TrackPointInput } from '@/src/db/types';
import { useTheme } from '@/src/theme';

export interface LiveRouteMapProps {
  points: readonly Pick<TrackPointInput, 'lat' | 'lng'>[];
  isTracking?: boolean;
  showsUserLocation?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

const LIVE_REGION_DELTA = 0.004;

/** Live GPS map rendering the active polyline and smoothly following the latest point. */
export function LiveRouteMap({
  points,
  isTracking = false,
  showsUserLocation = false,
  height = 240,
  style,
}: LiveRouteMapProps) {
  const { scheme, colors, spacing, radius } = useTheme();
  const mapRef = useRef<MapView | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  const coordinates: LatLng[] = useMemo(
    () => points.map((p) => ({ latitude: p.lat, longitude: p.lng })),
    [points],
  );

  const latest = coordinates.length > 0 ? coordinates[coordinates.length - 1] : null;
  const latestLat = latest?.latitude ?? null;
  const latestLng = latest?.longitude ?? null;

  useEffect(() => {
    if (!isMapReady || latestLat == null || latestLng == null) return;
    mapRef.current?.animateToRegion(
      {
        latitude: latestLat,
        longitude: latestLng,
        latitudeDelta: LIVE_REGION_DELTA,
        longitudeDelta: LIVE_REGION_DELTA,
      },
      350,
    );
  }, [isMapReady, latestLat, latestLng]);

  return (
    <View
      accessible
      accessibilityLabel={
        points.length === 0
          ? isTracking
            ? 'Live map waiting for GPS fix'
            : 'Live route map preview'
          : `Live map showing ${points.length} recorded GPS points`
      }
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
        userInterfaceStyle={scheme}
        showsUserLocation={showsUserLocation}
        followsUserLocation={showsUserLocation && coordinates.length === 0}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onMapReady={() => setIsMapReady(true)}>
        {coordinates.length >= 2 ? (
          <Polyline
            coordinates={coordinates}
            strokeColor={colors.primary}
            strokeWidth={4}
            lineCap="round"
            lineJoin="round"
          />
        ) : null}
        {coordinates.length >= 1 ? (
          <Marker
            coordinate={coordinates[0]}
            title="Start"
            pinColor={colors.success}
          />
        ) : null}
        {coordinates.length >= 2 && latest ? (
          <Marker
            coordinate={latest}
            title="Current position"
            pinColor={colors.primary}
          />
        ) : null}
      </MapView>

      {coordinates.length === 0 ? (
        <View pointerEvents="none" style={[styles.overlayWrap, { padding: spacing.md }]}>
          <View
            style={[
              styles.overlayCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              },
            ]}>
            <ThemedText variant="muted" style={styles.overlayText}>
              {isTracking
                ? 'Waiting for GPS fix…'
                : 'GPS route will appear here once recording starts.'}
            </ThemedText>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  overlayWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayCard: {
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '85%',
  },
  overlayText: {
    textAlign: 'center',
  },
});
