import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'features/attendance/attendance_home_page.dart';

final GoRouter _router = GoRouter(
  routes: <RouteBase>[
    GoRoute(
      path: '/',
      name: 'attendance',
      builder: (context, state) => const AttendanceHomePage(),
    ),
  ],
);

class RestaurantErpEmployeeApp extends StatelessWidget {
  const RestaurantErpEmployeeApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'RestaurantERP Employee',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF146C5A),
          brightness: Brightness.light,
        ),
        scaffoldBackgroundColor: const Color(0xFFF6F8F7),
        cardTheme: const CardThemeData(
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(20)),
          ),
        ),
      ),
      routerConfig: _router,
    );
  }
}
