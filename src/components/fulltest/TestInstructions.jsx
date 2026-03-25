import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Image, ScrollView } from 'react-native';


export default function TestInstructions({ onStart }) {
    return (
        <Modal visible transparent animationType="slide">
            <View style={instyles.backdrop}>
                <View style={instyles.box}>
                    <ScrollView contentContainerStyle={{ padding: 20 }}>
                        <View style={{ alignItems: 'center', marginBottom: 12 }}>
                            <Image source={require('../../assets/practice/Instructions-logo.png')} style={{ width: 120, height: 80, resizeMode: 'contain' }} />
                        </View>
                        <Text style={instyles.heading}>Instructions</Text>
                        <View style={{ marginTop: 16 }}>
                            <Text style={instyles.li}>• Each correct answer: +4</Text>
                            <Text style={instyles.li}>• Each wrong answer: -1</Text>
                            <Text style={instyles.li}>• Use navigation buttons to move between questions</Text>
                            <Text style={instyles.li}>• Timer: ~1 min per question</Text>
                            <Text style={instyles.li}>• No changes after submit</Text>
                        </View>


                        <TouchableOpacity style={instyles.startBtn} onPress={onStart}>
                            <Text style={{ color: '#fff', fontFamily: 'Poppins-Bold' }}>Start Test</Text>
                        </TouchableOpacity>


                        <TouchableOpacity style={instyles.backBtn} onPress={() => onStart()}>
                            <Text style={{ color: '#007ACC' }}>Close</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}


const instyles = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
    box: { width: '92%', maxHeight: '90%', backgroundColor: '#f5faff', borderRadius: 12, overflow: 'hidden' },
    heading: { backgroundColor: '#007ACC', color: '#fff', textAlign: 'center', padding: 12, fontSize: 20, fontFamily: 'Poppins-Bold', borderRadius: 8 },
    li: { fontSize: 15, marginBottom: 10, color: '#111' },
    startBtn: { marginTop: 16, backgroundColor: '#31CA31', padding: 12, borderRadius: 30, alignItems: 'center' },
    backBtn: { marginTop: 8, padding: 10, alignItems: 'center' }
});