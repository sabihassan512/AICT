import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { PROVIDER_GOOGLE, Marker } from "react-native-maps";
import * as Location from "expo-location";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRequireAuth } from "@/utils/auth/useAuth";
import { Play, Square, Users, Clock, MapPin } from "lucide-react-native";

export default function MapScreen() {
  useRequireAuth();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const mapRef = useRef(null);

  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const [shareId, setShareId] = useState(null);
  const [locationPermission, setLocationPermission] = useState(null);

  // Request location permissions
  useEffect(() => {
    (async () => {
      const { status: foregroundStatus } =
        await Location.requestForegroundPermissionsAsync();
      if (foregroundStatus === "granted") {
        const { status: backgroundStatus } =
          await Location.requestBackgroundPermissionsAsync();
        setLocationPermission(
          backgroundStatus === "granted" ? "background" : "foreground",
        );
      } else {
        setLocationPermission("denied");
      }
    })();
  }, []);

  // Get current location
  useEffect(() => {
    if (locationPermission && locationPermission !== "denied") {
      getCurrentLocation();
    }
  }, [locationPermission]);

  const getCurrentLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    } catch (error) {
      console.error("Error getting location:", error);
      Alert.alert("Error", "Could not get your current location");
    }
  };

  // Fetch user's groups
  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["groups"],
    queryFn: async () => {
      const response = await fetch("/api/groups");
      if (!response.ok) throw new Error("Failed to fetch groups");
      return response.json();
    },
  });

  // Fetch group locations if a group is selected
  const { data: groupLocations = [], refetch: refetchLocations } = useQuery({
    queryKey: ["groupLocations", selectedGroup?.id],
    queryFn: async () => {
      if (!selectedGroup) return [];
      const response = await fetch(`/api/location/group/${selectedGroup.id}`);
      if (!response.ok) throw new Error("Failed to fetch group locations");
      return response.json();
    },
    enabled: !!selectedGroup,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Start location sharing
  const startSharingMutation = useMutation({
    mutationFn: async ({ groupId, duration, location }) => {
      const response = await fetch("/api/location/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group_id: groupId,
          duration_minutes: duration,
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: 10,
        }),
      });
      if (!response.ok) throw new Error("Failed to start sharing");
      return response.json();
    },
    onSuccess: (data) => {
      setIsSharing(true);
      setShareId(data.id);
      refetchLocations();
    },
    onError: (error) => {
      Alert.alert("Error", "Failed to start location sharing");
    },
  });

  // Stop location sharing
  const stopSharingMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/location/share?share_id=${shareId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to stop sharing");
      return response.json();
    },
    onSuccess: () => {
      setIsSharing(false);
      setShareId(null);
      refetchLocations();
    },
    onError: (error) => {
      Alert.alert("Error", "Failed to stop location sharing");
    },
  });

  const handleStartSharing = () => {
    if (!selectedGroup) {
      Alert.alert(
        "Select Group",
        "Please select a group to share your location with",
      );
      return;
    }

    if (!currentLocation) {
      Alert.alert("Location Required", "Please enable location services");
      return;
    }

    Alert.alert(
      "Share Duration",
      "How long would you like to share your location?",
      [
        { text: "15 minutes", onPress: () => startSharing(15) },
        { text: "1 hour", onPress: () => startSharing(60) },
        { text: "24 hours", onPress: () => startSharing(1440) },
        { text: "Until I stop", onPress: () => startSharing(null) },
        { text: "Cancel", style: "cancel" },
      ],
    );
  };

  const startSharing = (duration) => {
    startSharingMutation.mutate({
      groupId: selectedGroup.id,
      duration,
      location: currentLocation,
    });
  };

  const handleStopSharing = () => {
    Alert.alert(
      "Stop Sharing",
      "Are you sure you want to stop sharing your location?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Stop",
          style: "destructive",
          onPress: () => stopSharingMutation.mutate(),
        },
      ],
    );
  };

  if (locationPermission === "denied") {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
        }}
      >
        <StatusBar style="dark" />
        <Text style={{ fontSize: 18, textAlign: "center", marginBottom: 20 }}>
          Location permission is required to use LiveTrack
        </Text>
        <TouchableOpacity
          onPress={() => Location.requestForegroundPermissionsAsync()}
          style={{
            backgroundColor: "#3B82F6",
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 8,
          }}
        >
          <Text style={{ color: "white", fontWeight: "600" }}>
            Enable Location
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />

      {/* Map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        region={currentLocation}
        showsUserLocation={true}
        showsMyLocationButton={false}
        followsUserLocation={false}
      >
        {/* Group member markers */}
        {groupLocations.map((location) => {
          if (!location.last_location) return null;
          const coords = location.last_location;
          return (
            <Marker
              key={location.id}
              coordinate={{
                latitude: coords.lat,
                longitude: coords.lng,
              }}
              title={location.user_name}
              description={`Last updated: ${new Date(location.updated_at).toLocaleTimeString()}`}
            />
          );
        })}
      </MapView>

      {/* Top controls */}
      <View
        style={{
          position: "absolute",
          top: insets.top + 10,
          left: 20,
          right: 20,
          backgroundColor: "white",
          borderRadius: 12,
          padding: 16,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "600", marginBottom: 12 }}>
          LiveTrack
        </Text>

        {/* Group selector */}
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 14, color: "#6B7280", marginBottom: 8 }}>
            Active Group
          </Text>
          {groupsLoading ? (
            <ActivityIndicator size="small" />
          ) : groups.length === 0 ? (
            <Text style={{ color: "#9CA3AF" }}>No groups available</Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {groups.map((group) => (
                <TouchableOpacity
                  key={group.id}
                  onPress={() => setSelectedGroup(group)}
                  style={{
                    backgroundColor:
                      selectedGroup?.id === group.id ? "#3B82F6" : "#F3F4F6",
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Users
                    size={14}
                    color={selectedGroup?.id === group.id ? "white" : "#6B7280"}
                  />
                  <Text
                    style={{
                      color:
                        selectedGroup?.id === group.id ? "white" : "#6B7280",
                      fontSize: 12,
                      fontWeight: "500",
                    }}
                  >
                    {group.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Sharing status */}
        {isSharing && (
          <View
            style={{
              backgroundColor: "#10B981",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 8,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginBottom: 12,
            }}
          >
            <Clock size={14} color="white" />
            <Text style={{ color: "white", fontSize: 12, fontWeight: "500" }}>
              Sharing location with {selectedGroup?.name}
            </Text>
          </View>
        )}
      </View>

      {/* Bottom controls */}
      <View
        style={{
          position: "absolute",
          bottom: insets.bottom + 20,
          left: 20,
          right: 20,
          flexDirection: "row",
          gap: 12,
        }}
      >
        {/* My location button */}
        <TouchableOpacity
          onPress={getCurrentLocation}
          style={{
            backgroundColor: "white",
            width: 50,
            height: 50,
            borderRadius: 25,
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 4,
            elevation: 3,
          }}
        >
          <MapPin size={24} color="#3B82F6" />
        </TouchableOpacity>

        {/* Share/Stop button */}
        <TouchableOpacity
          onPress={isSharing ? handleStopSharing : handleStartSharing}
          disabled={
            startSharingMutation.isPending || stopSharingMutation.isPending
          }
          style={{
            flex: 1,
            backgroundColor: isSharing ? "#EF4444" : "#3B82F6",
            height: 50,
            borderRadius: 25,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 8,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 4,
            elevation: 3,
          }}
        >
          {startSharingMutation.isPending || stopSharingMutation.isPending ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              {isSharing ? (
                <Square size={20} color="white" fill="white" />
              ) : (
                <Play size={20} color="white" fill="white" />
              )}
              <Text style={{ color: "white", fontWeight: "600", fontSize: 16 }}>
                {isSharing ? "Stop Sharing" : "Start Sharing"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
