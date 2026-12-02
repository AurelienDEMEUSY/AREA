# Toolchain for Flutter 3.50.1 stable (custom: ghcr.io/cirruslabs/flutter stops at 3.44.0).
FROM eclipse-temurin:17.0.21.1_2-jdk-noble
ENV ANDROID_HOME=/opt/android-sdk
ENV PATH=/opt/flutter/bin:/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/build-tools/36.0.0:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends unzip xz-utils git && rm -rf /var/lib/apt/lists/*
RUN curl -fsSLo /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-16111833_latest.zip \
 && echo "e025545c62a8e64c7559119566a569fb1dec5f60  /tmp/clt.zip" | sha1sum -c - \
 && mkdir -p $ANDROID_HOME/cmdline-tools && unzip -q /tmp/clt.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest && rm /tmp/clt.zip \
 && yes | sdkmanager --licenses > /dev/null \
 && sdkmanager --install "platform-tools" "platforms;android-36" "platforms;android-35" "build-tools;36.0.0" "ndk;28.2.13676358" "cmake;3.22.1" > /dev/null
RUN curl -fsSLo /tmp/flutter.tar.xz https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.50.1-stable.tar.xz \
 && echo "4ad17fc8462fbcef2ba19ff4a78c0a16b7147fde1add8578e267ea62cdb92678  /tmp/flutter.tar.xz" | sha256sum -c - \
 && tar -xJf /tmp/flutter.tar.xz -C /opt && rm /tmp/flutter.tar.xz \
 && git config --global --add safe.directory /opt/flutter \
 && flutter config --no-analytics --no-cli-animations && dart --disable-analytics \
 && flutter precache --android
ENTRYPOINT ["bash", "/scripts/container-build.sh"]
