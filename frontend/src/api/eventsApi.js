import apiClient from "./client";

export async function listEvents(params = {}) {
  const cleanedParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined
    )
  );
  const { data } = await apiClient.get("/api/events", { params: cleanedParams });
  return data;
}

export async function getEventById(eventId) {
  const { data } = await apiClient.get(`/api/events/${eventId}`);
  return data;
}

export async function createEvent(payload) {
  const { data } = await apiClient.post("/api/events", payload);
  return data;
}

export async function updateEvent(eventId, payload) {
  const { data } = await apiClient.put(`/api/events/${eventId}`, payload);
  return data;
}

export async function deleteEvent(eventId) {
  const { data } = await apiClient.delete(`/api/events/${eventId}`);
  return data;
}
