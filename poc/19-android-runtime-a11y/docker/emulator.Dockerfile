# Headless Android emulator (KVM) + adb + python3 for PoC 19. One system image only.
FROM eclipse-temurin:25.0.5.1_2-jre
ARG SYSIMG="system-images;android-36;google_apis;x86_64"
ENV ANDROID_HOME=/opt/android-sdk ANDROID_USER_HOME=/opt/android-user ANDROID_AVD_HOME=/opt/android-user/avd
ENV PATH=/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/platform-tools:/opt/android-sdk/emulator:$PATH
# Runtime libs the emulator binary links against even with -no-window.
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates unzip python3 \
      libpulse0 libnss3 libxcomposite1 libxcursor1 libxi6 libxtst6 libxdamage1 libxrandr2 libgl1 libegl1 \
      libasound2t64 libdbus-1-3 libfontconfig1 libxkbfile1 libxkbcommon0 libxkbcommon-x11-0 libx11-xcb1 libbsd0 \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSLo /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-16111833_latest.zip \
 && echo "e025545c62a8e64c7559119566a569fb1dec5f60  /tmp/clt.zip" | sha1sum -c - \
 && mkdir -p $ANDROID_HOME/cmdline-tools && unzip -q /tmp/clt.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest && rm /tmp/clt.zip \
 && yes | sdkmanager --licenses > /dev/null \
 && sdkmanager --install "platform-tools" "emulator" "$SYSIMG" > /dev/null
RUN mkdir -p $ANDROID_AVD_HOME && echo no | avdmanager create avd -n poc19 -k "$SYSIMG" -d pixel_6 \
 && cfg=$(find / -xdev -path '*poc19.avd/config.ini' 2>/dev/null | head -1) && echo "AVD config: $cfg" \
 && printf 'hw.ramSize=3072\nhw.cpu.ncore=4\ndisk.dataPartition.size=6G\nhw.keyboard=yes\n' >> "$cfg" \
 && emulator -list-avds | grep -x poc19
