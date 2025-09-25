import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Switch,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRequireAuth, useAuth } from "@/utils/auth/useAuth";
import {
  Settings as SettingsIcon,
  User,
  Phone,
  Shield,
  History,
  LogOut,
  Plus,
  Trash2,
} from "lucide-react-native";
import { useUser } from "@/utils/auth/useUser";

export default function SettingsScreen() {
  useRequireAuth();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { signOut } = useAuth();
  const { data: user, loading: userLoading } = useUser();

  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [locationHistoryEnabled, setLocationHistoryEnabled] = useState(false);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");

  // Fetch user profile
  const {
    data: profile,
    isLoading: profileLoading,
    refetch,
  } = useQuery({
    queryKey: ["userProfile"],
    queryFn: async () => {
      const response = await fetch("/api/users/profile");
      if (!response.ok) throw new Error("Failed to fetch profile");
      return response.json();
    },
    onSuccess: (data) => {
      setName(data.name || "");
      setPhone(data.phone || "");
      setLocationHistoryEnabled(data.location_history_enabled || false);
      setEmergencyContacts(data.emergency_contacts || []);
    },
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (updates) => {
      const response = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error("Failed to update profile");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      setEditingProfile(false);
      Alert.alert("Success", "Profile updated successfully");
    },
    onError: (error) => {
      Alert.alert("Error", "Failed to update profile");
    },
  });

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({
      name: name.trim(),
      phone: phone.trim(),
      location_history_enabled: locationHistoryEnabled,
      emergency_contacts: emergencyContacts,
    });
  };

  const handleAddEmergencyContact = () => {
    if (!newContactName.trim() || !newContactPhone.trim()) {
      Alert.alert("Error", "Please enter both name and phone number");
      return;
    }

    const newContact = {
      name: newContactName.trim(),
      phone: newContactPhone.trim(),
    };

    setEmergencyContacts([...emergencyContacts, newContact]);
    setNewContactName("");
    setNewContactPhone("");
  };

  const handleRemoveEmergencyContact = (index) => {
    Alert.alert(
      "Remove Contact",
      "Are you sure you want to remove this emergency contact?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            const updated = emergencyContacts.filter((_, i) => i !== index);
            setEmergencyContacts(updated);
          },
        },
      ],
    );
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => signOut(),
      },
    ]);
  };

  if (userLoading || profileLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#F9FAFB" }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 20,
          paddingHorizontal: 20,
          paddingBottom: 20,
          backgroundColor: "white",
          borderBottomWidth: 1,
          borderBottomColor: "#E5E7EB",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: 8,
          }}
        >
          <SettingsIcon size={28} color="#3B82F6" />
          <Text style={{ fontSize: 24, fontWeight: "700", color: "#111827" }}>
            Settings
          </Text>
        </View>
        <Text style={{ fontSize: 14, color: "#6B7280" }}>
          Manage your account and preferences
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
        {/* Profile Section */}
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <User size={20} color="#3B82F6" />
              <Text style={{ fontSize: 16, fontWeight: "600" }}>Profile</Text>
            </View>
            <TouchableOpacity
              onPress={() => setEditingProfile(!editingProfile)}
              style={{
                backgroundColor: editingProfile ? "#10B981" : "#3B82F6",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 6,
              }}
            >
              <Text style={{ color: "white", fontSize: 12, fontWeight: "500" }}>
                {editingProfile ? "Save" : "Edit"}
              </Text>
            </TouchableOpacity>
          </View>

          {editingProfile ? (
            <View style={{ gap: 12 }}>
              <View>
                <Text
                  style={{ fontSize: 14, color: "#6B7280", marginBottom: 4 }}
                >
                  Name
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  style={{
                    borderWidth: 1,
                    borderColor: "#D1D5DB",
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 16,
                  }}
                />
              </View>

              <View>
                <Text
                  style={{ fontSize: 14, color: "#6B7280", marginBottom: 4 }}
                >
                  Phone
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Your phone number"
                  keyboardType="phone-pad"
                  style={{
                    borderWidth: 1,
                    borderColor: "#D1D5DB",
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 16,
                  }}
                />
              </View>

              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={updateProfileMutation.isPending}
                style={{
                  backgroundColor: "#10B981",
                  paddingVertical: 12,
                  borderRadius: 8,
                  alignItems: "center",
                  marginTop: 8,
                }}
              >
                {updateProfileMutation.isPending ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: "white", fontWeight: "600" }}>
                    Save Changes
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <View>
                <Text style={{ fontSize: 14, color: "#6B7280" }}>Name</Text>
                <Text style={{ fontSize: 16, color: "#111827" }}>
                  {profile?.name || "Not set"}
                </Text>
              </View>
              <View>
                <Text style={{ fontSize: 14, color: "#6B7280" }}>Email</Text>
                <Text style={{ fontSize: 16, color: "#111827" }}>
                  {user?.email}
                </Text>
              </View>
              <View>
                <Text style={{ fontSize: 14, color: "#6B7280" }}>Phone</Text>
                <Text style={{ fontSize: 16, color: "#111827" }}>
                  {profile?.phone || "Not set"}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Privacy Settings */}
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <History size={20} color="#3B82F6" />
            <Text style={{ fontSize: 16, fontWeight: "600" }}>Privacy</Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{ fontSize: 14, fontWeight: "500", color: "#111827" }}
              >
                Location History
              </Text>
              <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                Save your location history for route playback
              </Text>
            </View>
            <Switch
              value={locationHistoryEnabled}
              onValueChange={setLocationHistoryEnabled}
              trackColor={{ false: "#D1D5DB", true: "#3B82F6" }}
              thumbColor={locationHistoryEnabled ? "#FFFFFF" : "#FFFFFF"}
            />
          </View>
        </View>

        {/* Emergency Contacts */}
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <Shield size={20} color="#EF4444" />
            <Text style={{ fontSize: 16, fontWeight: "600" }}>
              Emergency Contacts
            </Text>
          </View>

          {/* Existing contacts */}
          {emergencyContacts.length > 0 && (
            <View style={{ marginBottom: 16, gap: 8 }}>
              {emergencyContacts.map((contact, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: "#F9FAFB",
                    padding: 12,
                    borderRadius: 8,
                  }}
                >
                  <View>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "500",
                        color: "#111827",
                      }}
                    >
                      {contact.name}
                    </Text>
                    <Text style={{ fontSize: 12, color: "#6B7280" }}>
                      {contact.phone}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleRemoveEmergencyContact(index)}
                    style={{ padding: 4 }}
                  >
                    <Trash2 size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Add new contact */}
          <View style={{ gap: 12 }}>
            <TextInput
              value={newContactName}
              onChangeText={setNewContactName}
              placeholder="Contact name"
              style={{
                borderWidth: 1,
                borderColor: "#D1D5DB",
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
              }}
            />
            <TextInput
              value={newContactPhone}
              onChangeText={setNewContactPhone}
              placeholder="Phone number"
              keyboardType="phone-pad"
              style={{
                borderWidth: 1,
                borderColor: "#D1D5DB",
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
              }}
            />
            <TouchableOpacity
              onPress={handleAddEmergencyContact}
              style={{
                backgroundColor: "#EF4444",
                paddingVertical: 10,
                borderRadius: 8,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <Plus size={16} color="white" />
              <Text style={{ color: "white", fontWeight: "500" }}>
                Add Contact
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          onPress={handleSignOut}
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            padding: 16,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <LogOut size={20} color="#EF4444" />
          <Text style={{ fontSize: 16, fontWeight: "500", color: "#EF4444" }}>
            Sign Out
          </Text>
        </TouchableOpacity>

        {/* App Info */}
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            padding: 16,
            marginTop: 20,
            marginBottom: 40,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: "600", marginBottom: 8 }}>
            About LiveTrack
          </Text>
          <Text style={{ fontSize: 14, color: "#6B7280", lineHeight: 20 }}>
            LiveTrack helps you share your location safely with trusted groups
            and provides emergency features for your safety.
          </Text>
          <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 8 }}>
            Version 1.0.0
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
