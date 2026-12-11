import apiClient from "./client";

export async function createBooking(payload) {
  const { data } = await apiClient.post("/api/bookings", payload);
  return data;
}

export async function listMyBookings() {
  const { data } = await apiClient.get("/api/bookings/my");
  return data;
}

export async function getBookingById(bookingId) {
  const { data } = await apiClient.get(`/api/bookings/${bookingId}`);
  return data;
}

export async function cancelBooking(bookingId) {
  const { data } = await apiClient.post(`/api/bookings/${bookingId}/cancel`);
  return data;
}
