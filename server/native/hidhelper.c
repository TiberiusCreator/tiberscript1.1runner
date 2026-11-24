#include <IOKit/hid/IOHIDManager.h>
#include <IOKit/IOKitLib.h>
#include <CoreFoundation/CoreFoundation.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#define MAX_DEVICES 16
#define MAX_REPORT 1024

typedef struct {
  IOHIDDeviceRef device;
  uint64_t entry;
  int used;
  uint8_t buffer[MAX_REPORT];
} Slot;

static Slot slots[MAX_DEVICES];
static int listOnly = 0;
static pthread_mutex_t outLock = PTHREAD_MUTEX_INITIALIZER;

static void emit(uint8_t type, uint8_t n, const uint8_t *a, size_t alen, const uint8_t *b, size_t blen) {
  uint8_t out[4 + MAX_REPORT + 64];
  size_t len = alen + blen;
  if (len > MAX_REPORT + 60) return;
  out[0] = type; out[1] = n; out[2] = len & 255; out[3] = (len >> 8) & 255;
  if (alen) memcpy(out + 4, a, alen);
  if (blen) memcpy(out + 4 + alen, b, blen);
  pthread_mutex_lock(&outLock);
  size_t total = 4 + len, done = 0;
  while (done < total) {
    ssize_t w = write(1, out + done, total - done);
    if (w <= 0) exit(0);
    done += (size_t)w;
  }
  pthread_mutex_unlock(&outLock);
}

static int numberOf(IOHIDDeviceRef device, CFStringRef key) {
  CFTypeRef v = IOHIDDeviceGetProperty(device, key);
  int n = 0;
  if (v && CFGetTypeID(v) == CFNumberGetTypeID()) CFNumberGetValue((CFNumberRef)v, kCFNumberIntType, &n);
  return n;
}

static void textOf(IOHIDDeviceRef device, CFStringRef key, char *into, size_t size) {
  CFTypeRef v = IOHIDDeviceGetProperty(device, key);
  into[0] = 0;
  if (v && CFGetTypeID(v) == CFStringGetTypeID()) CFStringGetCString((CFStringRef)v, into, (CFIndex)size, kCFStringEncodingUTF8);
}

static void onReport(void *context, IOReturn result, void *sender, IOHIDReportType type, uint32_t id, uint8_t *report, CFIndex length) {
  (void)sender; (void)type;
  long n = (long)context;
  if (result != kIOReturnSuccess || length <= 0 || length > MAX_REPORT || n < 0 || n >= MAX_DEVICES || !slots[n].used) return;

  if (id != 0 && report[0] != (uint8_t)id) {
    uint8_t first = (uint8_t)id;
    emit(3, (uint8_t)n, &first, 1, report, (size_t)length);
  } else emit(3, (uint8_t)n, report, (size_t)length, NULL, 0);
}

static void onArrive(void *context, IOReturn result, void *sender, IOHIDDeviceRef device) {
  (void)context; (void)result; (void)sender;
  int vendor = numberOf(device, CFSTR(kIOHIDVendorIDKey)), product = numberOf(device, CFSTR(kIOHIDProductIDKey));
  char name[192], transport[32], serial[64];
  textOf(device, CFSTR(kIOHIDProductKey), name, sizeof name);
  serial[0] = 0;
  textOf(device, CFSTR(kIOHIDSerialNumberKey), serial, sizeof serial);
  textOf(device, CFSTR(kIOHIDTransportKey), transport, sizeof transport);

  if (!listOnly && vendor == 0x28de && numberOf(device, CFSTR(kIOHIDPrimaryUsagePageKey)) < 0xff00) return;
  if (listOnly) {
    printf("%04x:%04x  %-10s  usage %d/%d  %s\n", vendor, product, transport, numberOf(device, CFSTR(kIOHIDPrimaryUsagePageKey)), numberOf(device, CFSTR(kIOHIDPrimaryUsageKey)), name);
    return;
  }
  long n = -1;

  uint64_t entry = 0;
  io_service_t service = IOHIDDeviceGetService(device);
  if (service) IORegistryEntryGetRegistryEntryID(service, &entry);
  for (long i = 0; i < MAX_DEVICES; i++) if (slots[i].used && (slots[i].device == device || (entry && slots[i].entry == entry))) return;
  for (long i = 0; i < MAX_DEVICES; i++) if (!slots[i].used) { n = i; break; }
  if (n < 0) return;
  if (IOHIDDeviceOpen(device, kIOHIDOptionsTypeNone) != kIOReturnSuccess) return;
  slots[n].used = 1;
  slots[n].device = device;
  slots[n].entry = entry;
  CFRetain(device);
  IOHIDDeviceRegisterInputReportCallback(device, slots[n].buffer, MAX_REPORT, onReport, (void *)n);
  uint8_t head[5] = { vendor & 255, (vendor >> 8) & 255, product & 255, (product >> 8) & 255, 0 };
  if (strcasestr(transport, "usb")) head[4] = 1;
  else if (strcasestr(transport, "bluetooth")) head[4] = 2;

  CFTypeRef desc = IOHIDDeviceGetProperty(device, CFSTR(kIOHIDReportDescriptorKey));
  if (desc && CFGetTypeID(desc) == CFDataGetTypeID() && CFDataGetLength((CFDataRef)desc) <= MAX_REPORT)
    emit(4, (uint8_t)n, CFDataGetBytePtr((CFDataRef)desc), (size_t)CFDataGetLength((CFDataRef)desc), NULL, 0);

  if (serial[0] && strlen(name) + strlen(serial) + 2 < sizeof name) { size_t k = strlen(name); name[k] = 1; strcpy(name + k + 1, serial); }
  emit(1, (uint8_t)n, head, 5, (const uint8_t *)name, strlen(name));
}

static void onLeave(void *context, IOReturn result, void *sender, IOHIDDeviceRef device) {
  (void)context; (void)result; (void)sender;
  for (int i = 0; i < MAX_DEVICES; i++) {
    if (!slots[i].used || slots[i].device != device) continue;
    slots[i].used = 0;
    IOHIDDeviceRegisterInputReportCallback(device, slots[i].buffer, MAX_REPORT, NULL, NULL);
    CFRelease(device);
    slots[i].device = NULL;
    emit(2, (uint8_t)i, NULL, 0, NULL, 0);
  }
}

static int readAll(uint8_t *into, size_t count) {
  size_t done = 0;
  while (done < count) {
    ssize_t r = read(0, into + done, count - done);
    if (r <= 0) return 0;
    done += (size_t)r;
  }
  return 1;
}

static void *fromServer(void *arg) {
  CFRunLoopRef loop = (CFRunLoopRef)arg;
  for (;;) {
    uint8_t head[3];
    if (!readAll(head, 3)) exit(0);
    size_t length = (size_t)head[1] | ((size_t)head[2] << 8);
    if (length == 0 || length > MAX_REPORT) exit(0);
    uint8_t *bytes = malloc(length);
    if (!bytes || !readAll(bytes, length)) exit(0);
    int n = head[0];
    CFRunLoopPerformBlock(loop, kCFRunLoopDefaultMode, ^{
      if (n < MAX_DEVICES && slots[n].used) IOHIDDeviceSetReport(slots[n].device, kIOHIDReportTypeOutput, bytes[0], bytes, (CFIndex)length);
      free(bytes);
    });
    CFRunLoopWakeUp(loop);
  }
  return NULL;
}

static CFDictionaryRef matching(int vendor, int page, int usage) {
  CFMutableDictionaryRef d = CFDictionaryCreateMutable(kCFAllocatorDefault, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
  CFNumberRef v;
  if (vendor) { v = CFNumberCreate(kCFAllocatorDefault, kCFNumberIntType, &vendor); CFDictionarySetValue(d, CFSTR(kIOHIDVendorIDKey), v); CFRelease(v); }
  if (page) { v = CFNumberCreate(kCFAllocatorDefault, kCFNumberIntType, &page); CFDictionarySetValue(d, CFSTR(kIOHIDDeviceUsagePageKey), v); CFRelease(v); }
  if (usage) { v = CFNumberCreate(kCFAllocatorDefault, kCFNumberIntType, &usage); CFDictionarySetValue(d, CFSTR(kIOHIDDeviceUsageKey), v); CFRelease(v); }
  return d;
}

int main(int argc, char **argv) {
  CFMutableArrayRef wanted = CFArrayCreateMutable(kCFAllocatorDefault, 0, &kCFTypeArrayCallBacks);
  for (int i = 1; i < argc; i++) {
    if (!strcmp(argv[i], "--list")) { listOnly = 1; continue; }
    if (!strcmp(argv[i], "any")) {
      int usages[3] = { 4, 5, 8 };
      for (int u = 0; u < 3; u++) { CFDictionaryRef d = matching(0, 1, usages[u]); CFArrayAppendValue(wanted, d); CFRelease(d); }
      continue;
    }
    int vendor = (int)strtol(argv[i], NULL, 16);
    if (vendor > 0 && vendor < 0x10000) { CFDictionaryRef d = matching(vendor, 0, 0); CFArrayAppendValue(wanted, d); CFRelease(d); }
  }
  if (listOnly || CFArrayGetCount(wanted) == 0) {

    CFArrayRemoveAllValues(wanted);
    CFDictionaryRef a = matching(0, 1, 4), b = matching(0, 1, 5);
    CFArrayAppendValue(wanted, a); CFArrayAppendValue(wanted, b);
    CFRelease(a); CFRelease(b);
    if (!listOnly) { fprintf(stderr, "hidhelper: no vendor given\n"); return 2; }
  }
  IOHIDManagerRef manager = IOHIDManagerCreate(kCFAllocatorDefault, kIOHIDOptionsTypeNone);
  if (!manager) return 1;
  IOHIDManagerSetDeviceMatchingMultiple(manager, wanted);
  IOHIDManagerRegisterDeviceMatchingCallback(manager, onArrive, NULL);
  IOHIDManagerRegisterDeviceRemovalCallback(manager, onLeave, NULL);
  IOHIDManagerScheduleWithRunLoop(manager, CFRunLoopGetCurrent(), kCFRunLoopDefaultMode);
  IOHIDManagerOpen(manager, kIOHIDOptionsTypeNone);
  if (listOnly) {
    CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0.5, false);
    return 0;
  }
  pthread_t reader;
  pthread_create(&reader, NULL, fromServer, CFRunLoopGetCurrent());
  CFRunLoopRun();
  return 0;
}
