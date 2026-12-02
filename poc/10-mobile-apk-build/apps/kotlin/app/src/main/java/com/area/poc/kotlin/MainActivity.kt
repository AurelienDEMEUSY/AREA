package com.area.poc.kotlin

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp

val WORKFLOWS = listOf("GitHub → Discord", "Gmail → Slack", "Timer → Webhook")

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("settings", Context.MODE_PRIVATE)
        setContent { MaterialTheme { Surface(Modifier.fillMaxSize().safeDrawingPadding()) { App(prefs) } } }
    }
}

@Composable
fun App(prefs: android.content.SharedPreferences) {
    var settings by remember { mutableStateOf(false) }
    Column {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceAround) {
            TextButton(onClick = { settings = false }) { Text(stringResource(R.string.workflows)) }
            TextButton(onClick = { settings = true }) { Text(stringResource(R.string.settings)) }
        }
        if (settings) Settings(prefs) else WorkflowList()
    }
}

@Composable
fun WorkflowList() {
    val enabled = remember { mutableStateMapOf<String, Boolean>() }
    WORKFLOWS.forEach { name ->
        val label = stringResource(R.string.toggle_a11y, name)
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically) {
            Text(name)
            Switch(checked = enabled[name] == true, onCheckedChange = { enabled[name] = it },
                modifier = Modifier.semantics { contentDescription = label })
        }
    }
}

@Composable
fun Settings(prefs: android.content.SharedPreferences) {
    var url by remember { mutableStateOf(prefs.getString("serverUrl", "http://10.0.2.2:8080")!!) }
    var saved by remember { mutableStateOf(false) }
    val a11y = stringResource(R.string.save_a11y)
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(value = url, onValueChange = { url = it; saved = false },
            label = { Text(stringResource(R.string.server_url)) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Button(onClick = { prefs.edit().putString("serverUrl", url).apply(); saved = true },
            modifier = Modifier.semantics { contentDescription = a11y }) { Text(stringResource(R.string.save)) }
        if (saved) Text(stringResource(R.string.saved), Modifier.semantics { liveRegion = LiveRegionMode.Polite })
    }
}
