#import <Foundation/Foundation.h>
#import <CoreBluetooth/CoreBluetooth.h>
#include <pthread.h>
#include <unistd.h>
#include <stdlib.h>
#include <spawn.h>
#include <sys/wait.h>
#include <mach-o/dyld.h>

extern char **environ;

extern int responsibility_spawnattrs_setdisclaim(posix_spawnattr_t *attrs, int disclaim) __attribute__((weak_import));

static NSString *const SERVICE = @"ab7de9be-89fe-49ad-828f-118f09df7fd0";
static NSString *const INPUT = @"ab7de9be-89fe-49ad-828f-118f09df7fd2";
static NSString *const COMMAND = @"649d4ac9-8eb7-4e6c-af44-1ea54fe5f005";
static NSString *const ANSWER = @"c765a961-d9d8-4d36-a20a-5315b111836a";

static pthread_mutex_t outLock = PTHREAD_MUTEX_INITIALIZER;

static void emit(uint8_t type, uint8_t n, const uint8_t *a, size_t alen, const uint8_t *b, size_t blen) {
  uint8_t out[4 + 1100];
  size_t len = alen + blen;
  if (len > 1096) return;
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

static const char *nameOf(int product) {
  switch (product) {
    case 0x2066: return "Joy-Con 2 (R)";
    case 0x2067: return "Joy-Con 2 (L)";
    case 0x2069: return "Pro Controller 2";
    case 0x2073: return "GameCube Controller";
    default: return "Switch 2 Controller";
  }
}

@interface Pad : NSObject
@property (strong) CBPeripheral *peripheral;
@property (strong) CBCharacteristic *command;
@property int n;
@property int product;
@property BOOL announced;
@end
@implementation Pad
@end

@interface Helper : NSObject <CBCentralManagerDelegate, CBPeripheralDelegate>
@property (strong) CBCentralManager *central;
@property (strong) NSMutableArray<Pad *> *pads;
@property int next;
@end

@implementation Helper
- (instancetype)init {
  self = [super init];
  _pads = [NSMutableArray array];
  _central = [[CBCentralManager alloc] initWithDelegate:self queue:nil];
  return self;
}
- (Pad *)padFor:(CBPeripheral *)p { for (Pad *x in _pads) if (x.peripheral == p) return x; return nil; }
- (Pad *)padNumbered:(int)n { for (Pad *x in _pads) if (x.n == n) return x; return nil; }

- (NSDictionary *)known { NSDictionary *d = [[NSUserDefaults standardUserDefaults] dictionaryForKey:@"switch2"]; return d ? d : @{}; }
- (void)remember:(Pad *)pad {
  NSMutableDictionary *d = [[self known] mutableCopy];
  d[pad.peripheral.identifier.UUIDString] = @(pad.product);
  [[NSUserDefaults standardUserDefaults] setObject:d forKey:@"switch2"];
}
- (Pad *)track:(CBPeripheral *)p product:(int)product {
  Pad *pad = [Pad new];
  pad.peripheral = p; pad.product = product; pad.n = 0;
  for (int k = 0; k < 64; k++) if (![self padNumbered:k]) { pad.n = k; break; }
  [_pads addObject:pad];
  p.delegate = self;
  return pad;
}
- (void)centralManagerDidUpdateState:(CBCentralManager *)c {
  if (c.state == CBManagerStatePoweredOn) {
    NSDictionary *known = [self known];
    NSMutableArray *ids = [NSMutableArray array];
    for (NSString *u in known) { NSUUID *x = [[NSUUID alloc] initWithUUIDString:u]; if (x) [ids addObject:x]; }

    for (CBPeripheral *p in [c retrievePeripheralsWithIdentifiers:ids]) {
      if ([self padFor:p]) continue;
      [self track:p product:[known[p.identifier.UUIDString] intValue]];
      [c connectPeripheral:p options:nil];
    }
    [c scanForPeripheralsWithServices:nil options:@{ CBCentralManagerScanOptionAllowDuplicatesKey: @YES }];
  }
  else if (c.state == CBManagerStateUnauthorized) fprintf(stderr, "blehelper: this computer does not allow Bluetooth here\n");
}

- (void)centralManager:(CBCentralManager *)c didDiscoverPeripheral:(CBPeripheral *)p advertisementData:(NSDictionary<NSString *, id> *)adv RSSI:(NSNumber *)rssi {
  NSData *m = adv[CBAdvertisementDataManufacturerDataKey];
  if (m.length < 9) return;
  const uint8_t *b = m.bytes;
  if (b[0] != 0x53 || b[1] != 0x05 || b[5] != 0x7e || b[6] != 0x05) return;
  int product = b[7] | (b[8] << 8);
  if (product < 0x2060) return;
  Pad *was = [self padFor:p];
  if (was) { if (p.state == CBPeripheralStateDisconnected) [c connectPeripheral:p options:nil]; return; }
  [self track:p product:product];
  [c connectPeripheral:p options:nil];
}
- (void)centralManager:(CBCentralManager *)c didConnectPeripheral:(CBPeripheral *)p { [p discoverServices:@[ [CBUUID UUIDWithString:SERVICE] ]]; }
- (void)centralManager:(CBCentralManager *)c didFailToConnectPeripheral:(CBPeripheral *)p error:(NSError *)e { [self drop:p]; }
- (void)centralManager:(CBCentralManager *)c didDisconnectPeripheral:(CBPeripheral *)p error:(NSError *)e { [self drop:p]; }

- (void)drop:(CBPeripheral *)p {
  Pad *pad = [self padFor:p];
  if (!pad) return;
  if (pad.announced) emit(2, (uint8_t)pad.n, NULL, 0, NULL, 0);
  pad.announced = NO; pad.command = nil;
  if (_central.state == CBManagerStatePoweredOn) [_central connectPeripheral:p options:nil];
}
- (void)peripheral:(CBPeripheral *)p didDiscoverServices:(NSError *)e { for (CBService *s in p.services) [p discoverCharacteristics:nil forService:s]; }
- (void)peripheral:(CBPeripheral *)p didDiscoverCharacteristicsForService:(CBService *)s error:(NSError *)e {
  Pad *pad = [self padFor:p];
  if (!pad || pad.announced) return;
  for (CBCharacteristic *ch in s.characteristics) {
    NSString *u = ch.UUID.UUIDString.lowercaseString;
    if ([u isEqualToString:INPUT] || [u isEqualToString:ANSWER]) [p setNotifyValue:YES forCharacteristic:ch];
    if ([u isEqualToString:COMMAND]) pad.command = ch;
  }
  if (pad.product < 0x2060) return;
  [self remember:pad];
  const char *name = nameOf(pad.product);
  uint8_t head[5] = { 0x7e, 0x05, pad.product & 255, (pad.product >> 8) & 255, 2 };
  emit(1, (uint8_t)pad.n, head, 5, (const uint8_t *)name, strlen(name));
  pad.announced = YES;

  uint8_t mask[12] = { 0x0c, 0x91, 0x01, 0x02, 0x00, 0x04, 0x00, 0x00, 0x07, 0x00, 0x00, 0x00 };
  uint8_t on[12] = { 0x0c, 0x91, 0x01, 0x04, 0x00, 0x04, 0x00, 0x00, 0x07, 0x00, 0x00, 0x00 };
  [self write:pad bytes:mask length:12];
  [self write:pad bytes:on length:12];
}
- (void)write:(Pad *)pad bytes:(const uint8_t *)b length:(size_t)length {
  if (!pad.command || !length) return;
  [pad.peripheral writeValue:[NSData dataWithBytes:b length:length] forCharacteristic:pad.command type:CBCharacteristicWriteWithoutResponse];
}
- (void)peripheral:(CBPeripheral *)p didUpdateValueForCharacteristic:(CBCharacteristic *)ch error:(NSError *)e {
  Pad *pad = [self padFor:p];
  if (!pad || !ch.value.length) return;
  uint8_t kind = [ch.UUID.UUIDString.lowercaseString isEqualToString:INPUT] ? 0x05 : 0xfe;
  emit(3, (uint8_t)pad.n, &kind, 1, ch.value.bytes, ch.value.length);
}
@end

static Helper *helper = nil;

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
  (void)arg;
  for (;;) {
    uint8_t head[3];
    if (!readAll(head, 3)) exit(0);
    size_t length = (size_t)head[1] | ((size_t)head[2] << 8);
    if (length == 0 || length > 1024) exit(0);
    uint8_t *bytes = malloc(length);
    if (!bytes || !readAll(bytes, length)) exit(0);
    int n = head[0];
    dispatch_async(dispatch_get_main_queue(), ^{
      Pad *pad = [helper padNumbered:n];
      if (pad && length > 1) [helper write:pad bytes:bytes + 1 length:length - 1];
      free(bytes);
    });
  }
  return NULL;
}

int main(void) {
  if (!getenv("BLEHELPER_OWN") && responsibility_spawnattrs_setdisclaim) {
    posix_spawnattr_t attrs;
    char path[4096];
    uint32_t size = sizeof path;
    if (posix_spawnattr_init(&attrs) == 0 && responsibility_spawnattrs_setdisclaim(&attrs, 1) == 0 && _NSGetExecutablePath(path, &size) == 0) {
      setenv("BLEHELPER_OWN", "1", 1);
      char *args[] = { path, NULL };
      pid_t pid;
      if (posix_spawn(&pid, path, NULL, &attrs, args, environ) == 0) {
        int status = 0;
        waitpid(pid, &status, 0);
        return WIFEXITED(status) ? WEXITSTATUS(status) : 1;
      }
    }
  }
  @autoreleasepool {
    helper = [Helper new];
    pthread_t reader;
    pthread_create(&reader, NULL, fromServer, NULL);
    [[NSRunLoop mainRunLoop] run];
  }
  return 0;
}
